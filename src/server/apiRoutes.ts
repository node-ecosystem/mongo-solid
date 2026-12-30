import { type Context, Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'

import api from './api'
import config from './config'
import { IS_PRODUCTION } from '../../config.default'

const apiRoutes = new Hono()

apiRoutes.post('/login', async (c: Context) => {
  // Read on each request: the middleware sets the configuration after this module is imported
  const { enabled, authCookieKey, authCookiePassword } = config.options.auth
  if (!IS_PRODUCTION || !enabled) return c.json({ success: true })
  const { password } = await c.req.json<{ password: string }>()
  if (password === authCookiePassword) {
    // Sent back to the application only, not to what else is served next to its base URL
    const path = config.site.baseUrl.replace(/\/$/, '') || '/'
    c.header('Set-Cookie', `${authCookieKey}=${authCookiePassword}; HttpOnly; Secure; SameSite=Lax; Path=${path}; Max-Age=34560000`) // 400 days
    return c.json({ success: true })
  }
  return c.json({ error: 'Unauthorized' }, 401)
})

apiRoutes.post('/:functionName', async (c: Context) => {
  const { enabled, authCookieKey, authCookiePassword } = config.options.auth
  if (
    IS_PRODUCTION
    && enabled
    && !c.req.raw.headers.get('cookie')?.includes(`${authCookieKey}=${authCookiePassword}`)
  ) return c.json({ error: 'Not authenticated' }, 401)
  const functionName = c.req.param('functionName') as keyof typeof api
  if (!Object.hasOwn(api, functionName)) return c.json({ error: 'Function not found' }, 400)
  try {
    let payload = null
    const contentType = c.req.header('content-type')
    if (contentType) {
      if (contentType.includes('application/json')) payload = await c.req.json<any>()
      else if (contentType.includes('multipart/form-data')) payload = await c.req.parseBody()
      else return c.json({ error: 'Unsupported Content-Type' }, 400)
    }
    const result = await api[functionName](payload)
    return result instanceof Response ? result : c.json(result)
  } catch (error) {
    console.error(error)
    // The client shows the `error` field, so it has to carry the message
    return error instanceof HTTPException ? c.json({ error: error.message }, error.status) : c.json({ error: 'Internal Server Error' }, 500)
  }
})

export default apiRoutes
