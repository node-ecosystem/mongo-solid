/**
What the sign-in form and OpenID Connect share.
*/
import type { Context } from 'hono'

export const SESSION_SECONDS = 24 * 60 * 60
const PAGE_DATA_SUFFIX = '.pageContext.json'

// The cookies are sent to the application only, not to what else is served next to its base URL
export const getCookiePath = (baseUrl: string) => baseUrl.replace(/\/$/, '') || '/'

// Answers a request without a session. `getSignInUrl` is given where the visitor was going
export async function askToSignIn(c: Context, baseUrl: string, getSignInUrl: (returnTo: string) => string | Promise<string>) {
  const { pathname, search } = new URL(c.req.url)
  const isGet = c.req.method === 'GET'
  // The data of a page, asked by the router when the visitor changes page: it follows a
  // redirect only when told this way
  if (isGet && pathname.endsWith(PAGE_DATA_SUFFIX)) {
    const page = pathname.slice(0, -PAGE_DATA_SUFFIX.length)
    const returnTo = (page === `${baseUrl}index` ? baseUrl : page) + search
    return c.json({ _redirect: await getSignInUrl(returnTo) })
  }
  // Only a navigation starts a sign-in: another request would overwrite the one in progress
  const isNavigation = isGet && c.req.header('accept')?.includes('text/html')
  return isNavigation
    ? c.redirect(await getSignInUrl(pathname + search))
    : c.json({ error: 'Not authenticated: reload the page to sign in.' }, 401)
}
