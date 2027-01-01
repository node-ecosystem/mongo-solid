import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'

import { Hono } from 'hono'

import { CLIENT_ID, CLIENT_SECRET, startFakeIdp } from '../helpers/fakeIdp.ts'

const idp = await startFakeIdp()

const APP_URL = 'https://admin.example.com/app'

// The configuration is read once, when the modules are first imported: set it up, then import them
delete process.env.NODE_ENV
process.env.ME_CONFIG_BASICAUTH_USERNAME = 'admin'
process.env.ME_CONFIG_BASICAUTH_PASSWORD = 's3cret'
process.env.ME_CONFIG_OIDCAUTH_ISSUER = idp.issuer
process.env.ME_CONFIG_OIDCAUTH_BASEURL = APP_URL
process.env.ME_CONFIG_OIDCAUTH_CLIENTID = CLIENT_ID
process.env.ME_CONFIG_OIDCAUTH_CLIENTSECRET = CLIENT_SECRET
process.env.ME_CONFIG_OIDCAUTH_SECRET = 'cookie-s3cret'

const { authentication, getAuthConfigError } = await import('@/server/auth')
const { configure, default: config } = await import('@/server/config')

const app = new Hono()
  .use(...authentication('/app/'))
  .all('*', (c) => c.text('protected'))

const request = (path: string, init?: RequestInit) => app.request(`https://admin.example.com${path}`, init)

const enable = (strategy?: 'basic' | 'oidc') => configure({ useBasicAuth: strategy === 'basic', useOidcAuth: strategy === 'oidc' })

const getCookies = (response: Response) => response.headers.getSetCookie().map((cookie) => cookie.split('; ', 1)[0])

const navigate = (path: string, cookie = '') => request(path, { headers: { accept: 'text/html', cookie } })

// Goes to the provider and comes back, as a browser would
async function signIn() {
  const start = await navigate('/app/db/shop?page=2')
  const authorize = await fetch(start.headers.get('location')!, { redirect: 'manual' })
  const callback = new URL(authorize.headers.get('location')!)
  const [signInCookie] = getCookies(start)
  const response = await navigate(callback.pathname + callback.search, signInCookie)
  const session = getCookies(response).find((cookie) => cookie.startsWith('mongo-solid-session='))!
  return { response, session, signInCookie, callback }
}

after(idp.close)

describe('authentication', () => {
  it('asks for nothing when not enabled', async () => {
    enable()

    assert.equal((await request('/app/')).status, 200)
  })
})

describe('basic authentication', () => {
  const authorization = (username: string, password: string) => `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`

  it('challenges a visitor without the right username and password, whatever NODE_ENV is', async () => {
    enable('basic')

    for (const header of ['', authorization('admin', 'wrong'), authorization('other', 's3cret')]) {
      const response = await request('/app/', { headers: { authorization: header } })

      assert.equal(response.status, 401)
      assert.equal(response.headers.get('www-authenticate'), 'Basic realm="Mongo Solid"')
    }
    assert.equal((await request('/app/', { headers: { authorization: authorization('admin', 's3cret') } })).status, 200)
  })

  it('refuses a form posted by another site, though the browser adds the credentials', async () => {
    enable('basic')
    const post = (origin: string) => request('/app/api/collectionImport', {
      method: 'POST',
      headers: { authorization: authorization('admin', 's3cret'), 'content-type': 'multipart/form-data; boundary=x', origin }
    })

    assert.equal((await post('https://evil.example.com')).status, 403)
    assert.equal((await post('https://admin.example.com')).status, 200)
  })
})

describe('OpenID Connect authentication', () => {
  it('sends a visitor to the provider with a code flow protected by PKCE, state and nonce', async () => {
    enable('oidc')

    const response = await navigate('/app/')
    const url = new URL(response.headers.get('location')!)

    assert.equal(response.status, 302)
    assert.equal(url.origin + url.pathname, `${idp.issuer}/authorize`)
    assert.equal(url.searchParams.get('response_type'), 'code')
    assert.equal(url.searchParams.get('redirect_uri'), `${APP_URL}/callback`)
    assert.equal(url.searchParams.get('scope'), 'openid profile email')
    assert.equal(url.searchParams.get('code_challenge_method'), 'S256')
    assert.equal(url.searchParams.has('acr_values'), false)
    for (const name of ['code_challenge', 'state', 'nonce']) assert.ok(url.searchParams.get(name), name)
  })

  it('opens the application where the visitor was going once signed in', async () => {
    enable('oidc')

    const { response, session } = await signIn()
    const [, ...attributes] = response.headers.getSetCookie().find((cookie) => cookie.startsWith('mongo-solid-session='))!.split('; ')

    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), '/app/db/shop?page=2')
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/app']) assert.ok(attributes.includes(attribute), attribute)
    assert.equal((await navigate('/app/db/shop', session)).status, 200)
    assert.equal((await request('/app/api/documentCreate', { method: 'POST', headers: { cookie: session, 'content-type': 'application/json' } })).status, 200)
  })

  it('refuses the API without a session', async () => {
    enable('oidc')

    const response = await request('/app/api/documentCreate', { method: 'POST', headers: { 'content-type': 'application/json' } })

    assert.equal(response.status, 401)
    assert.equal(response.headers.get('set-cookie'), null)
  })

  it('refuses a forged cookie, and the sign-in cookie in place of the session one', async () => {
    enable('oidc')
    const { session, signInCookie } = await signIn()

    for (const cookie of [`${session.slice(0, -1)}${session.endsWith('A') ? 'B' : 'A'}`, signInCookie.replace('sign-in', 'session')]) {
      assert.equal((await navigate('/app/', cookie)).status, 302, cookie)
    }
  })

  it('refuses the answer of the provider to another sign-in', async (t) => {
    t.mock.method(console, 'error', () => {})
    enable('oidc')
    const { callback } = await signIn()
    const [otherSignIn] = getCookies(await navigate('/app/'))

    const response = await navigate(callback.pathname + callback.search, otherSignIn)

    assert.equal(response.status, 401)
    assert.ok(getCookies(response).every((cookie) => !/^mongo-solid-session=./.test(cookie)))
    assert.equal((await navigate(callback.pathname + callback.search)).status, 400)
  })

  it('tells the router to leave when it asks for the data of a page', async () => {
    enable('oidc')

    const response = await request('/app/index.pageContext.json')
    const { _redirect } = await response.json() as { _redirect: string }
    const authorize = await fetch(_redirect, { redirect: 'manual' })
    const callback = new URL(authorize.headers.get('location')!)
    const back = await navigate(callback.pathname + callback.search, getCookies(response)[0])

    assert.equal(response.status, 200)
    assert.equal(back.headers.get('location'), '/app/')
  })

  it('does not send a signed-in visitor to another site', async () => {
    const other = new Hono().use(...authentication('/'))
    enable('oidc')

    const start = await other.request('https://admin.example.com//evil.example.com/', { headers: { accept: 'text/html' } })
    const authorize = await fetch(start.headers.get('location')!, { redirect: 'manual' })
    const callback = new URL(authorize.headers.get('location')!)
    // The application of this test is at the root: the callback of the public URL is answered there
    const response = await other.request(`https://admin.example.com/callback${callback.search}`, { headers: { cookie: getCookies(start)[0] } })

    assert.equal(response.headers.get('location'), '/evil.example.com/')
  })

  it('ends its session and the one of the provider on logout', async () => {
    enable('oidc')
    const { session } = await signIn()

    const response = await navigate('/app/logout', session)
    const url = new URL(response.headers.get('location')!)

    assert.equal(url.origin + url.pathname, `${idp.issuer}/end-session`)
    assert.equal(url.searchParams.get('post_logout_redirect_uri'), APP_URL)
    assert.ok(url.searchParams.get('id_token_hint'))
    assert.match(response.headers.get('set-cookie')!, /^mongo-solid-session=; Max-Age=0/)
  })

  it('lets nobody in when it is not fully configured', async (t) => {
    t.mock.method(console, 'error', () => {})
    enable('oidc')
    const { clientID } = config.oidcAuth
    config.oidcAuth.clientID = ''
    t.after(() => {
      config.oidcAuth.clientID = clientID
    })

    assert.match((await getAuthConfigError())!, /ME_CONFIG_OIDCAUTH_CLIENTID/)
    assert.equal((await navigate('/app/')).status, 500)
  })

  it('reports the optional openid-client package when it is not installed', async (t) => {
    t.mock.method(console, 'error', () => {})
    enable('oidc')

    const error = await getAuthConfigError(() => Promise.reject(new Error('Cannot find package')))

    assert.match(error!, /"openid-client"/)
  })
})
