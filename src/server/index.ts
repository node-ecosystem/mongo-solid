import { cors } from 'hono/cors'
import { Hono } from 'hono/quick'
// (?) TODO logger can help
// import { logger } from 'hono/logger'
import { renderPage } from 'vike-lite/server'

import apiRoutes from './apiRoutes'
import config from './config'

export { configure } from './config'

// config.mongodb is either one connection or a list of them
export const hasConnectionString = () => [config.mongodb].flat().some((connection) => connection.connectionString)

// The base URL, when there is one, is part of the path of every request
const app = new Hono().basePath(import.meta.env.BASE_URL)

// app.use(logger())

if (process.env.NODE_ENV === 'production') app.use(cors())

app.route('/api', apiRoutes)

app.get('*', async (c) => {
  return await renderPage(c.req.raw, { headers: c.req.raw.headers })
})

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'Internal Server Error' }, 500)
})

export default app
