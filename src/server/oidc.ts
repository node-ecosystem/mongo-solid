/**
OpenID Connect sign-in, with the authorization code flow.

Takes the place of `express-openid-connect`, which mongo-express uses and only works with Express:
same routes (`login`, `callback`, `logout`) and same settings. The session is a signed cookie, so
the server keeps nothing.
*/
import type { Context, MiddlewareHandler } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { html } from 'hono/html'
import { sign, verify } from 'hono/jwt'
import type * as OpenIdClient from 'openid-client'

import config from './config'

const SESSION_COOKIE = 'mongo-solid-session'
// What the callback needs to check the answer of the provider
const SIGN_IN_COOKIE = 'mongo-solid-sign-in'
const SESSION_SECONDS = 24 * 60 * 60
const SIGN_IN_SECONDS = 10 * 60
// Browsers drop a cookie of more than 4096 characters, attributes included
const MAX_TOKEN_LENGTH = 3800
const PAGE_DATA_SUFFIX = '.pageContext.json'

type SignIn = { state: string, nonce: string, codeVerifier: string, returnTo: string }
type Session = { sub: string, idToken?: string }

const isHttpUrl = (value: string | undefined) => URL.canParse(value!) && ['http:', 'https:'].includes(new URL(value!).protocol)

// An optional dependency of the package: only loaded when OpenID Connect is enabled
const loadOpenIdClient = () => import('openid-client')

// Why OpenID Connect cannot work as configured, if it is enabled
export async function getOidcConfigError(load: () => Promise<unknown> = loadOpenIdClient): Promise<string | undefined> {
  if (!config.useOidcAuth) return
  const { issuerBaseURL, baseURL, clientID, clientSecret, secret } = config.oidcAuth
  const missing = Object.entries({
    'ME_CONFIG_OIDCAUTH_ISSUER (oidcAuth.issuerBaseURL)': issuerBaseURL,
    'ME_CONFIG_OIDCAUTH_CLIENTID (oidcAuth.clientID)': clientID,
    'ME_CONFIG_OIDCAUTH_CLIENTSECRET (oidcAuth.clientSecret)': clientSecret,
    'ME_CONFIG_OIDCAUTH_SECRET (oidcAuth.secret)': secret
  }).filter(([, value]) => !value).map(([name]) => name)
  if (missing.length > 0) return `OpenID Connect authentication needs ${missing.join(', ')}.`
  if (secret!.length < 8) return 'ME_CONFIG_OIDCAUTH_SECRET (oidcAuth.secret) must have at least 8 characters.'
  if (!isHttpUrl(issuerBaseURL)) return 'ME_CONFIG_OIDCAUTH_ISSUER (oidcAuth.issuerBaseURL) must be an http or https URL.'
  if (!isHttpUrl(baseURL)) return 'ME_CONFIG_OIDCAUTH_BASEURL (oidcAuth.baseURL) must be the full public URL of the application, for example https://example.com/mongo-solid.'
  try {
    await load()
  } catch (error) {
    console.error(error)
    return 'OpenID Connect authentication needs the optional dependency "openid-client", which could not be loaded: install it with "npm install openid-client".'
  }
}

const providers = new Map<string, Promise<OpenIdClient.Configuration>>()

async function discoverProvider() {
  const openid = await loadOpenIdClient()
  const { issuerBaseURL, clientID, clientSecret, clientAuthMethod } = config.oidcAuth
  const key = JSON.stringify([issuerBaseURL, clientID, clientSecret, clientAuthMethod])
  let provider = providers.get(key)
  if (!provider) {
    const issuer = new URL(issuerBaseURL!)
    const clientAuthentication = clientAuthMethod === 'client_secret_post'
      ? openid.ClientSecretPost(clientSecret)
      : openid.ClientSecretBasic(clientSecret)
    provider = openid.discovery(issuer, clientID!, undefined, clientAuthentication,
      issuer.protocol === 'http:' ? { execute: [openid.allowInsecureRequests] } : undefined)
    providers.set(key, provider)
  }
  try {
    return await provider
  } catch (error) {
    // Asked again by the next request if the provider could not be reached
    providers.delete(key)
    throw error
  }
}

const getPublicUrl = () => config.oidcAuth.baseURL!.replace(/\/$/, '')

const getCookieOptions = (baseUrl: string) => ({
  path: baseUrl.replace(/\/$/, '') || '/',
  httpOnly: true,
  secure: new URL(config.oidcAuth.baseURL!).protocol === 'https:',
  // Lax, not Strict: the callback is a navigation coming from the site of the provider
  sameSite: 'Lax' as const
})

// `use` keeps a token of one cookie from being accepted as the other one
const signToken = (use: string, payload: SignIn | Session, seconds: number) => {
  const { issuerBaseURL, clientID, secret } = config.oidcAuth
  const exp = Math.floor(Date.now() / 1000) + seconds
  return sign({ ...payload, use, iss: issuerBaseURL, aud: clientID, exp }, secret!, 'HS256')
}

async function readCookie<T extends SignIn | Session>(c: Context, name: string, use: string): Promise<T | undefined> {
  const token = getCookie(c, name)
  if (!token) return
  const { issuerBaseURL, clientID, secret } = config.oidcAuth
  try {
    const payload = await verify(token, secret!, 'HS256')
    if (payload.use === use && payload.iss === issuerBaseURL && payload.aud === clientID) return payload as unknown as T
  } catch {
    // Expired, or not signed with the secret
  }
}

// Remembers where the visitor was going, and returns the page of the provider to send them to
async function startSignIn(c: Context, baseUrl: string, returnTo: string) {
  const openid = await loadOpenIdClient()
  const provider = await discoverProvider()
  const signIn = {
    state: openid.randomState(),
    nonce: openid.randomNonce(),
    codeVerifier: openid.randomPKCECodeVerifier(),
    // `//host` would be read as the address of another site
    returnTo: returnTo.replace(/^\/{2,}/, '/')
  }
  const parameters = Object.fromEntries(Object.entries(config.oidcAuth.authorizationParams).filter(([, value]) => value)) as Record<string, string>
  const url = openid.buildAuthorizationUrl(provider, {
    ...parameters,
    redirect_uri: `${getPublicUrl()}/callback`,
    state: signIn.state,
    nonce: signIn.nonce,
    code_challenge: await openid.calculatePKCECodeChallenge(signIn.codeVerifier),
    code_challenge_method: 'S256'
  })
  setCookie(c, SIGN_IN_COOKIE, await signToken('sign-in', signIn, SIGN_IN_SECONDS), { ...getCookieOptions(baseUrl), maxAge: SIGN_IN_SECONDS })
  c.header('Cache-Control', 'no-store')
  return url.href
}

const showMessage = (c: Context, message: string, status: 200 | 400 | 401) => c.html(
  html`<!doctype html><meta charset="utf-8"><title>${message}</title><p>${message}</p><p><a href="${config.oidcAuth.baseURL}">Sign in</a></p>`,
  status
)

async function completeSignIn(c: Context, baseUrl: string) {
  const signIn = await readCookie<SignIn>(c, SIGN_IN_COOKIE, 'sign-in')
  if (!signIn) return showMessage(c, 'The sign-in has expired, or was started from another address.', 400)
  deleteCookie(c, SIGN_IN_COOKIE, getCookieOptions(baseUrl))

  try {
    // The public URL rather than the one of the request, which a reverse proxy changes
    const callbackUrl = new URL(`${getPublicUrl()}/callback`)
    callbackUrl.search = new URL(c.req.url).search
    const openid = await loadOpenIdClient()
    const tokens = await openid.authorizationCodeGrant(await discoverProvider(), callbackUrl, {
      pkceCodeVerifier: signIn.codeVerifier,
      expectedState: signIn.state,
      expectedNonce: signIn.nonce,
      idTokenExpected: true
    })

    const { sub } = tokens.claims()!
    // The ID token tells the provider which session to end on logout. It is left out when too large
    let token = await signToken('session', { sub, idToken: tokens.id_token }, SESSION_SECONDS)
    if (token.length > MAX_TOKEN_LENGTH) token = await signToken('session', { sub }, SESSION_SECONDS)
    setCookie(c, SESSION_COOKIE, token, { ...getCookieOptions(baseUrl), maxAge: SESSION_SECONDS })

    return c.redirect(signIn.returnTo)
  } catch (error) {
    console.error(error)
    return showMessage(c, 'The sign-in failed.', 401)
  }
}

async function signOut(c: Context, baseUrl: string) {
  const session = await readCookie<Session>(c, SESSION_COOKIE, 'session')
  deleteCookie(c, SESSION_COOKIE, getCookieOptions(baseUrl))

  if (config.oidcAuth.idpLogout) {
    const openid = await loadOpenIdClient()
    const provider = await discoverProvider()
    if (provider.serverMetadata().end_session_endpoint) {
      return c.redirect(openid.buildEndSessionUrl(provider, {
        post_logout_redirect_uri: config.oidcAuth.baseURL!,
        ...(session?.idToken && { id_token_hint: session.idToken })
      }).href)
    }
  }
  return showMessage(c, 'Signed out of Mongo Solid.', 200)
}

// Lets through the visitors signed in with the provider, and sends the others to it
export function requireOidcAuth(baseUrl: string): MiddlewareHandler {
  return async (c, next) => {
    if (!config.useOidcAuth) return next()
    // Never let a request through because the authentication cannot work
    const configError = await getOidcConfigError()
    if (configError) throw new Error(configError)

    const { pathname, search } = new URL(c.req.url)
    const isGet = c.req.method === 'GET'
    if (isGet) {
      if (pathname === `${baseUrl}login`) return c.redirect(await startSignIn(c, baseUrl, baseUrl))
      if (pathname === `${baseUrl}callback`) return completeSignIn(c, baseUrl)
      if (pathname === `${baseUrl}logout`) return signOut(c, baseUrl)
    }
    if (await readCookie<Session>(c, SESSION_COOKIE, 'session')) return next()

    // The data of a page, asked by the router when the visitor changes page: it follows a
    // redirect only when told this way
    if (isGet && pathname.endsWith(PAGE_DATA_SUFFIX)) {
      const page = pathname.slice(0, -PAGE_DATA_SUFFIX.length)
      const returnTo = (page === `${baseUrl}index` ? baseUrl : page) + search
      return c.json({ _redirect: await startSignIn(c, baseUrl, returnTo) })
    }
    // Only a navigation starts a sign-in: another request would overwrite the one in progress
    const isNavigation = isGet && c.req.header('accept')?.includes('text/html')
    return isNavigation
      ? c.redirect(await startSignIn(c, baseUrl, pathname + search))
      : c.json({ error: 'Not authenticated: reload the page to sign in.' }, 401)
  }
}
