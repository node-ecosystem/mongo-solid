import path from 'node:path'

import { getRequestListener } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono/quick'

// The package is used from any directory: nothing may be resolved from the current one
const root = path.resolve(import.meta.dirname, '..')

// What the one calling can fix: the command prints the message of these without a stack
const configError = (message) => Object.assign(new Error(message), { code: 'ERR_MONGO_SOLID_CONFIG' })

// '/', or the path with a slash at both ends, as the server expects it: '/mongo-solid/'
function getBaseUrl(baseUrl) {
  const normalized = `/${baseUrl}/`.replaceAll(/\/{2,}/g, '/')
  // It is written as is in the pages and in a cookie
  if (!/^\/(?:[\w~-][\w.~-]*\/)*$/.test(normalized)) throw configError(`Invalid base URL: ${baseUrl}`)
  return normalized
}

let isSetUp = false

/**
The application, to mount in another one.

@param {import('./middleware.d.mts').Config} [config]
@returns {Promise<import('./middleware.d.mts').MongoSolid>}
*/
export default async function mongoSolid(config = {}) {
  const baseUrl = getBaseUrl(config.site?.baseUrl ?? process.env.ME_CONFIG_SITE_BASEURL ?? '/')

  // The server is a module, imported once, and so is its configuration
  if (isSetUp) throw configError('mongo-solid is already set up: it can be mounted once per process.')
  isSetUp = true

  // The server reads the base URL when it is imported
  process.env.ME_CONFIG_SITE_BASEURL = baseUrl
  const { default: vikeApp, configure, getAuthConfigError, hasConnectionString } = await import('../dist/server/index.mjs')

  configure({ ...config, site: { ...config.site, baseUrl } })
  if (!hasConnectionString()) {
    throw configError('No MongoDB connection string configured: pass --url to the command, set ME_CONFIG_MONGODB_URL, or give mongodb.connectionString to the middleware.')
  }
  const authConfigError = await getAuthConfigError()
  if (authConfigError) throw configError(authConfigError)

  const app = new Hono()

  if (process.env.ENTRY_NODE === 'true') {
    app.use((await import('hono/compress')).compress())
  }

  app.use(`${baseUrl}*`, serveStatic({
    root: path.join(root, 'dist', 'client'),
    // The files are not below the base URL on disk
    rewriteRequestPath: (requestPath) => requestPath.slice(baseUrl.length - 1)
  }))

  app.route('/', vikeApp)

  // The host application keeps its own Request and Response
  const listener = getRequestListener(app.fetch, { overrideGlobalObjects: false })

  const isBelowBaseUrl = (url) => {
    const [pathname] = url.split('?', 1)
    return pathname.startsWith(baseUrl) || `${pathname}/` === baseUrl
  }

  const middleware = (req, res, next) => {
    // Express and Connect cut the path a middleware is mounted at off `url`: the application routes on the whole of it
    const url = req.originalUrl ?? req.url
    if (next && !isBelowBaseUrl(url)) return next()
    req.url = url
    // A body parser ahead in the application has read the request: hand over what it read
    if (req.readableEnded && req.body !== undefined && !Buffer.isBuffer(req.rawBody)) {
      // What express.urlencoded() read goes back to the form it was, as the sign-in one is sent
      const isForm = req.headers['content-type']?.startsWith('application/x-www-form-urlencoded')
      const encode = (body) => isForm ? new URLSearchParams(body).toString() : JSON.stringify(body)
      req.rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(typeof req.body === 'string' ? req.body : encode(req.body))
    }
    return listener(req, res)
  }
  middleware.fetch = app.fetch

  return middleware
}
