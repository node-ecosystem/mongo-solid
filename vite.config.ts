import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import vikeLite from 'vike-lite/vite'
import vikeLiteSolid from 'vike-lite-solid/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/**
The npm package is one build, mounted in applications that are not known when it is built.

The base URL is the one it is mounted at, while Vite and vike-lite fix it when building. The
built code reads it when it runs instead: on the server from the configuration, in the browser
from what `+Head.tsx` hands over. Both end with a slash, as `import.meta.env.BASE_URL` does.
*/
const RUNTIME_BASE_URL = {
  client: 'globalThis.__MONGO_SOLID_BASE_URL__',
  ssr: '(process.env.ME_CONFIG_SITE_BASEURL||"/")'
}

const isVikeLite = (id: string) => /[\\/]vike-lite[\\/]/.test(id)

function mountableBuild(): Plugin {
  return {
    name: 'mongo-solid:mountable-build',
    apply: 'build',
    enforce: 'pre',
    applyToEnvironment(environment) {
      const baseUrl = RUNTIME_BASE_URL[environment.name as keyof typeof RUNTIME_BASE_URL]
      const env = '({BASE_URL:' + baseUrl + '})'
      let hasRuntimeBaseUrl = false
      return {
        name: `mongo-solid:mountable-build:${environment.name}`,
        enforce: 'pre',
        transform: {
          // Asked for the few modules that read one of the two, instead of every module of the build
          filter: { code: /BASE_URL|process\.env\.NODE_ENV/ },
          handler(code, id) {
            let patched = code
              .replaceAll('import.meta.env.BASE_URL', () => baseUrl)
              // const { BASE_URL } = import.meta.env
              .replaceAll(/(?<=\{\s*BASE_URL\s*\}\s*=\s*)import\.meta\.env\b/g, () => env)
            if (isVikeLite(id)) {
              if (patched !== code) hasRuntimeBaseUrl = true
              // vike-lite serves the files of the build in production only, and the application the
              // package is mounted in chooses its own NODE_ENV: a build is always one
              patched = patched.replaceAll('process.env.NODE_ENV', '"production"')
            }
            if (patched !== code) return { code: patched, map: null }
          }
        },
        buildEnd(error) {
          // Otherwise the router would silently keep serving from the root
          if (!error && !hasRuntimeBaseUrl) {
            throw new Error('vike-lite no longer reads BASE_URL the way mountableBuild() in vite.config.ts expects')
          }
        }
      }
    }
  }
}

export default defineConfig(async ({ mode }) => {
  // Add ME_CONFIG_ env vars to process.env
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'ME_CONFIG_'))

  return {
    root: 'src',
    cacheDir: '../.vite',
    plugins: [
      tailwindcss(),
      vikeLite({
        serverEntry: 'server/index.ts'
      }),
      vikeLiteSolid(),
      ...(process.env.NODE_ENV === 'production' ? [
        mountableBuild(),
        (await import('vite-plugin-pwa')).VitePWA({
          registerType: 'autoUpdate', // Automatically updates the service worker
          devOptions: {
            // enabled: true,  // Enable PWA in development mode
            type: 'module'
          },
          manifest: {
            name: 'Mongo Solid',
            short_name: 'MongoSolid',
            theme_color: '#3F51B5',
            background_color: '#3367D6',
            // Relative to the manifest, wherever the application is mounted
            start_url: '.',
            scope: '.',
            icons: [
              {
                src: 'icons/logo-192.png',
                sizes: '192x192',
                type: 'image/png'
              }
            ]
          }
        }).map((plugin) => ({
          ...plugin,
          // Prevent from generating registerSW.js inside /dist/server
          applyToEnvironment(environment: { name: string }) {
            return environment.name === 'client'
          }
        }))
      ] : [])
    ],
    server: {
      port: 3000
    },
    ssr: {
      // Bundle them so SSR uses a single solid-js instance, otherwise hydration fails.
      // Not detected automatically with Yarn PnP
      noExternal: [/^@solid-primitives\//]
    },
    build: {
      outDir: '../dist',
      minify: true
    },
    experimental: {
      // Same reason as mountableBuild(): the lazy chunks and the files they refer to are addressed
      // from the base URL of the running application, not from the root
      renderBuiltUrl: (filename: string, { hostType, ssr }: { hostType: 'js' | 'css' | 'html', ssr: boolean }) => hostType === 'js'
        ? { runtime: `${RUNTIME_BASE_URL[ssr ? 'ssr' : 'client']}+${JSON.stringify(filename)}` }
        : { relative: true }
    },
    envPrefix: 'ME_CONFIG_',
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src')
      }
    }
  }
})
