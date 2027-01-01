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

const enable = (strategy?: 'basic' | 'oidc') => {
  config.authStrategy = undefined
  configure({ useBasicAuth: strategy === 'basic', useOidcAuth: strategy === 'oidc' })
}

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

describe('sign-in form', () => {
  // As with ME_CONFIG_BASICAUTH_ENABLED also set: the form takes the place of the prompt
  const enableForm = () => {
    enable('basic')
    config.authStrategy = 'form'
  }

  const post = (password: string, { returnTo = '/app/db/shop?page=2', address = '10.0.0.1', origin = 'https://admin.example.com' } = {}) => app.request(
    `https://admin.example.com/app/login?returnTo=${encodeURIComponent(returnTo)}`,
    { method: 'POST', headers: { origin }, body: new URLSearchParams({ username: 'admin', password }) },
    { incoming: { socket: { remoteAddress: address } } }
  )

  it('sends a visitor to a form password managers can fill, not to the prompt of the browser', async () => {
    enableForm()

    const response = await navigate('/app/db/shop?page=2')
    const form = await navigate(response.headers.get('location')!)
    const page = await form.text()

    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), '/app/login?returnTo=%2Fapp%2Fdb%2Fshop%3Fpage%3D2')
    assert.equal(form.status, 200)
    for (const part of ['action="/app/login?returnTo=%2Fapp%2Fdb%2Fshop%3Fpage%3D2"', 'autocomplete="username"', 'autocomplete="current-password"']) {
      assert.ok(page.includes(part), part)
    }
    assert.equal((await request('/app/api/documentCreate', { method: 'POST', headers: { 'content-type': 'application/json' } })).status, 401)
    assert.deepEqual(await (await request('/app/index.pageContext.json')).json(), { _redirect: '/app/login?returnTo=%2Fapp%2F' })
  })

  it('opens the application where the visitor was going, until they sign out', async () => {
    enableForm()

    const response = await post('s3cret')
    const [session] = getCookies(response)
    const attributes = new Set(response.headers.get('set-cookie')!.split('; '))

    assert.equal(response.status, 303)
    assert.equal(response.headers.get('location'), '/app/db/shop?page=2')
    for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/app']) assert.ok(attributes.has(attribute), attribute)
    assert.equal((await navigate('/app/db/shop', session)).status, 200)

    const logout = await navigate('/app/logout', session)

    assert.equal(logout.headers.get('location'), '/app/login')
    assert.match(logout.headers.get('set-cookie')!, /^mongo-solid-form-session=; Max-Age=0/)
  })

  it('refuses a wrong password, a form of another site, and a forged cookie', async () => {
    enableForm()

    const wrong = await post('wrong')

    assert.equal(wrong.status, 401)
    assert.equal(wrong.headers.get('set-cookie'), null)
    assert.equal((await post('s3cret', { origin: 'https://evil.example.com' })).status, 403)
    assert.equal((await navigate('/app/', 'mongo-solid-form-session=forged')).status, 302)
  })

  it('ends the sessions when the password changes', async (t) => {
    enableForm()
    const [session] = getCookies(await post('s3cret'))
    t.after(() => {
      config.basicAuth.password = 's3cret'
    })
    config.basicAuth.password = 'another'

    assert.equal((await navigate('/app/', session)).status, 302)
  })

  it('does not send a signed-in visitor outside of the application', async () => {
    enableForm()

    for (const returnTo of ['https://evil.example.com/', '//evil.example.com/', String.raw`/\evil.example.com`, 'http://localhost//evil.example.com', '/elsewhere']) {
      assert.equal((await post('s3cret', { returnTo })).headers.get('location'), '/app/', returnTo)
    }
  })

  it('stops an address after 10 failed attempts, even with the right password', async () => {
    enableForm()
    const address = '10.0.0.2'
    for (let i = 0; i < 10; i++) assert.equal((await post('wrong', { address })).status, 401)

    const response = await post('s3cret', { address })

    assert.equal(response.status, 429)
    assert.ok(Number(response.headers.get('retry-after')) > 0)
    assert.equal((await post('s3cret', { address: '10.0.0.3' })).status, 303)
  })
})

describe('authentication strategy', () => {
  it('enables the authentication it names', async () => {
    enable()
    config.authStrategy = 'basic'
    assert.equal((await request('/app/')).status, 401)

    config.authStrategy = 'oidc'
    assert.match((await navigate('/app/')).headers.get('location')!, /\/authorize\?/)
  })

  it('lets nobody in with an unknown one, or with the form and OpenID Connect together', async (t) => {
    t.mock.method(console, 'error', () => {})
    const app = new Hono().use(...authentication('/')).all('*', (c) => c.text('protected'))

    for (const [strategy, oidc] of [['fomr', undefined], ['form', 'oidc']] as const) {
      enable(oidc)
      config.authStrategy = strategy

      assert.ok(await getAuthConfigError(), strategy)
      assert.equal((await app.request('/')).status, 500, strategy)
    }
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
