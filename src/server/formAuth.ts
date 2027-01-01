/**
Sign-in form, the `form` strategy of mongo-express: the username and password of `basicAuth`,
asked by a page that password managers can fill, instead of the prompt of the browser.

Same routes as mongo-express (`login`, `logout`). The session is a signed cookie, so the server
keeps nothing but the count of the failed attempts.
*/
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage } from 'node:http'

import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { html } from 'hono/html'
import { sign, verify } from 'hono/jwt'

import { isFormAuth } from './authStrategy'
import config from './config'
import { askToSignIn, getCookiePath, SESSION_SECONDS } from './session'

const SESSION_COOKIE = 'mongo-solid-form-session'
const MAX_FAILURES = 10
const FAILURES_WINDOW_MS = 15 * 60 * 1000

// Without a secret of their own, a restart signs everyone out
const randomSecret = randomBytes(32).toString('hex')

// Signs the sessions. The credentials are part of it: changing one of them ends them all
const getSessionKey = () => {
  const { username, password } = config.basicAuth
  return createHmac('sha256', config.site.sessionSecret || randomSecret).update(JSON.stringify([username, password])).digest('hex')
}

// Hashed to one length: comparing takes the same time whatever is wrong
const digest = (value: unknown) => createHash('sha256').update(typeof value === 'string' ? value : '').digest()

function areCredentials(username: unknown, password: unknown) {
  // Both are always compared: `&&` would tell a wrong username from a wrong password
  const isUsername = timingSafeEqual(digest(username), digest(config.basicAuth.username))
  const isPassword = timingSafeEqual(digest(password), digest(config.basicAuth.password))
  return isUsername && isPassword
}

const failures = new Map<string, { count: number, resetAt: number }>()

function getFailures(address: string) {
  const now = Date.now()
  // The oldest come first, as an address keeps its place until its time is up
  for (const [key, { resetAt }] of failures) {
    if (resetAt > now) break
    failures.delete(key)
  }
  return failures.get(address) ?? { count: 0, resetAt: now + FAILURES_WINDOW_MS }
}

// Of the connection: a header giving another one can be forged. Unknown outside of Node.js
const getAddress = (c: Context) => (c.env as { incoming?: IncomingMessage } | undefined)?.incoming?.socket.remoteAddress ?? ''

// Only a path of the application: anything else could send the visitor to another site
function getReturnPath(returnTo: string | undefined, baseUrl: string) {
  const origin = 'http://localhost'
  if (!returnTo || !URL.canParse(returnTo, origin)) return baseUrl
  const url = new URL(returnTo, origin)
  // `//host` would be read as the address of another site
  const pathname = url.pathname.replace(/^\/{2,}/, '/')
  return url.origin === origin && pathname.startsWith(baseUrl) ? pathname + url.search : baseUrl
}

async function isSignedIn(c: Context) {
  const token = getCookie(c, SESSION_COOKIE)
  if (!token) return false
  try {
    await verify(token, getSessionKey(), 'HS256')
    return true
  } catch {
    // Expired, or signed with another secret or other credentials
    return false
  }
}

const getCookieOptions = (c: Context, baseUrl: string) => ({
  path: getCookiePath(baseUrl),
  httpOnly: true,
  // A browser drops a Secure cookie sent over http. The origin tells what a reverse proxy hides
  secure: [c.req.url, c.req.header('origin')].some((url) => url?.startsWith('https:')),
  sameSite: 'Lax' as const
})

function showForm(c: Context, baseUrl: string, returnTo: string, status: 200 | 401 | 429, message?: string) {
  c.header('Cache-Control', 'no-store')
  return c.html(html`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sign in - Mongo Solid</title>
<style>
  :root { color-scheme: light dark; font-family: system-ui, sans-serif }
  body { display: grid; place-items: center; min-height: 100vh; box-sizing: border-box; margin: 0; padding: 1rem }
  form { display: grid; gap: .5rem; width: 100%; max-width: 20rem }
  h1 { margin: 0 0 .5rem; font-size: 1.25rem }
  input, button { padding: .5rem .75rem; border: 1px solid GrayText; border-radius: .25rem; font: inherit }
  button { margin-top: .5rem; border-color: #1d4ed8; background: #1d4ed8; color: #fff; cursor: pointer }
  p { margin: 0; color: #dc2626 }
</style>
<main>
  <form method="post" action="${`${baseUrl}login?returnTo=${encodeURIComponent(returnTo)}`}">
    <h1>Mongo Solid</h1>
    ${message ? html`<p role="alert">${message}</p>` : ''}
    <label for="username">Username</label>
    <input id="username" name="username" autocomplete="username" autocapitalize="none" required autofocus>
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required>
    <button type="submit">Sign in</button>
  </form>
</main>
</html>`, status)
}

async function signIn(c: Context, baseUrl: string, returnTo: string) {
  const { username, password } = await c.req.parseBody()

  // Nothing is awaited from here to the count of a failure: attempts sent at once are all counted
  const address = getAddress(c)
  const failed = getFailures(address)
  if (failed.count >= MAX_FAILURES) {
    c.header('Retry-After', String(Math.ceil((failed.resetAt - Date.now()) / 1000)))
    return showForm(c, baseUrl, returnTo, 429, 'Too many failed attempts. Try again later.')
  }
  if (!areCredentials(username, password)) {
    failed.count++
    failures.set(address, failed)
    return showForm(c, baseUrl, returnTo, 401, 'Wrong username or password.')
  }

  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS
  setCookie(c, SESSION_COOKIE, await sign({ exp }, getSessionKey(), 'HS256'), { ...getCookieOptions(c, baseUrl), maxAge: SESSION_SECONDS })
  // 303: the page is then asked with GET
  return c.redirect(returnTo, 303)
}

// Lets through the visitors signed in with the form, and sends the others to it
export function requireFormAuth(baseUrl: string): MiddlewareHandler {
  return async (c, next) => {
    if (!isFormAuth()) return next()

    const { pathname } = new URL(c.req.url)
    const isGet = c.req.method === 'GET'
    if (pathname === `${baseUrl}login` && (isGet || c.req.method === 'POST')) {
      const returnTo = getReturnPath(c.req.query('returnTo'), baseUrl)
      if (isGet && await isSignedIn(c)) return c.redirect(returnTo)
      return isGet ? showForm(c, baseUrl, returnTo, 200) : signIn(c, baseUrl, returnTo)
    }
    if (isGet && pathname === `${baseUrl}logout`) {
      deleteCookie(c, SESSION_COOKIE, getCookieOptions(c, baseUrl))
      return c.redirect(`${baseUrl}login`)
    }
    return await isSignedIn(c)
      ? next()
      : askToSignIn(c, baseUrl, (returnTo) => `${baseUrl}login?returnTo=${encodeURIComponent(returnTo)}`)
  }
}
