import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { Hono } from 'hono/quick'
// (?) TODO logger can help
// import { logger } from 'hono/logger'
import { renderPage } from 'vike-lite/server'

import apiRoutes from './apiRoutes'
import { authentication } from './auth'
import config from './config'
import { healthCheck } from './healthCheck'

export { getAuthConfigError } from './auth'
export { configure } from './config'

// config.mongodb is either one connection or a list of them
export const hasConnectionString = () => [config.mongodb].flat().some((connection) => connection.connectionString)

// The base URL, when there is one, is part of the path of every request
const app = new Hono().basePath(import.meta.env.BASE_URL)

// app.use(logger())

if (process.env.NODE_ENV === 'production') app.use(cors())

// Ahead of the authentication, as probes have no credentials
app.use(healthCheck(import.meta.env.BASE_URL))

// Ahead of the API and of the pages. The static files are public, as they hold no data
app.use(...authentication(import.meta.env.BASE_URL))

app.route('/api', apiRoutes)

app.get('*', async (c) => {
  return await renderPage(c.req.raw, { headers: c.req.raw.headers })
})

app.onError((error, c) => {
  // What the authentication refuses carries its response, with the challenge the browser asks with
  if (error instanceof HTTPException) return error.getResponse()
  console.error(error)
  return c.json({ error: 'Internal Server Error' }, 500)
})

export default app
