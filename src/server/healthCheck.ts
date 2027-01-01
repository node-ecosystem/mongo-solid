/**
Health check of mongo-express, for the probes of containers and load balancers: 200 once MongoDB
has been reached, 503 until then. It does not ping the server again once connected.
*/
import type { MiddlewareHandler } from 'hono'

import config from './config'
import { connectClient } from './db'

export function healthCheck(baseUrl: string): MiddlewareHandler {
  return async (c, next) => {
    // Read on each request: the middleware sets the configuration after this module is imported
    const path = `/${baseUrl}/${config.healthCheck.path}`.replaceAll(/\/{2,}/g, '/')
    if (c.req.path !== path || (c.req.method !== 'GET' && c.req.method !== 'HEAD')) return next()

    c.header('Cache-Control', 'no-store')
    try {
      // The first request which needs the connection makes it: a probe can be that one
      if (!globalThis.mongo) await connectClient()
      return c.json({ status: 'ok' })
    } catch (error) {
      console.error(error)
      // The reason stays in the logs, as anyone can ask
      return c.json({ status: 'error', error: 'No MongoDB connection' }, 503)
    }
  }
}
