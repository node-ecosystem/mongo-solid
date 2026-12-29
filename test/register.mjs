// The sources are written for a bundler: they import through the `@/` alias and omit file
// extensions. Node strips the TypeScript types by itself but resolves neither, so this hook
// maps both onto real files and lets the tests run against `src` without a build step.
import { existsSync, statSync } from 'node:fs'
import { registerHooks } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'src')
const SUFFIXES = ['', '.ts', '/index.ts']

const isFile = (file) => existsSync(file) && statSync(file).isFile()

// Dependencies must keep Node's own resolution
const isProjectFile = (parentURL) => {
  if (!parentURL?.startsWith('file:')) return false
  const relative = path.relative(ROOT, fileURLToPath(parentURL))
  return !relative.startsWith('..') && !path.isAbsolute(relative) && !/^(\.yarn|node_modules)[/\\]/.test(relative)
}

const getBasePath = (specifier, parentURL) => {
  if (specifier.startsWith('@/')) return path.join(SRC, specifier.slice(2))
  if (specifier.startsWith('.')) return path.resolve(path.dirname(fileURLToPath(parentURL)), specifier)
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (isProjectFile(context.parentURL)) {
      const basePath = getBasePath(specifier, context.parentURL)
      if (basePath) {
        for (const suffix of SUFFIXES) {
          if (isFile(basePath + suffix)) return nextResolve(pathToFileURL(basePath + suffix).href, context)
        }
      }
    }
    return nextResolve(specifier, context)
  }
})
