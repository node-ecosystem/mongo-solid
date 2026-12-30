import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'

import type { PageContextServer } from 'vike-lite'

// The configuration is read once, when the modules are first imported: set it up, then import them
process.env.NODE_ENV = 'production'
process.env.ME_CONFIG_AUTH_COOKIE_ENABLED = 'true'
process.env.ME_CONFIG_AUTH_COOKIE_KEY = 'auth-key'
process.env.ME_CONFIG_AUTH_COOKIE_PASSWORD = 's3cret'

const { default: api } = await import('@/server/api')
const { default: apiRoutes } = await import('@/server/apiRoutes')
const { configure } = await import('@/server/config')
const { getIsAuthorized } = await import('@/utils/getIsAuthorized')

const post = (functionName: string, payload: unknown, cookie?: string) => {
  const headers = new Headers({ 'content-type': 'application/json' })
  if (cookie) headers.set('cookie', cookie)
  return apiRoutes.request(`/${functionName}`, { method: 'POST', body: JSON.stringify(payload), headers })
}

const stubDocumentCreate = (t: TestContext) => t.mock.method(api, 'documentCreate', async () => ({}))

const pageContext = (cookie?: string) => ({ headers: new Headers(cookie ? { cookie } : {}) }) as unknown as PageContextServer

describe('cookie authentication in production', () => {
  describe('POST /api/login', () => {
    it('refuses a wrong or missing password without setting a cookie', async () => {
      for (const payload of [{ password: 'wrong' }, {}]) {
        const response = await post('login', payload)

        assert.equal(response.status, 401)
        assert.equal(response.headers.get('set-cookie'), null)
      }
    })

    it('sets a cookie that scripts cannot read and that opens the API', async (t) => {
      const handler = stubDocumentCreate(t)

      const login = await post('login', { password: 's3cret' })
      const [cookie, ...attributes] = login.headers.get('set-cookie')!.split('; ')
      const response = await post('documentCreate', {}, cookie)

      assert.equal(login.status, 200)
      assert.ok(attributes.includes('HttpOnly'))
      assert.ok(attributes.includes('Path=/'))
      assert.equal(response.status, 200)
      assert.equal(handler.mock.callCount(), 1)
    })

    it('keeps the cookie to the base URL the application is mounted at', async () => {
      configure({ site: { baseUrl: '/mongo-solid/' } })

      const login = await post('login', { password: 's3cret' })
      configure({ site: { baseUrl: '/' } })

      assert.ok(login.headers.get('set-cookie')!.split('; ').includes('Path=/mongo-solid'))
    })
  })

  describe('POST /api/:functionName', () => {
    for (const [reason, cookie] of [['no cookie', undefined], ['a wrong cookie', 'auth-key=wrong']] as const) {
      it(`refuses a request with ${reason} without calling the function`, async (t) => {
        const handler = stubDocumentCreate(t)

        const response = await post('documentCreate', {}, cookie)

        assert.equal(response.status, 401)
        assert.equal(handler.mock.callCount(), 0)
      })
    }

    it('accepts the cookie among others', async (t) => {
      stubDocumentCreate(t)

      const response = await post('documentCreate', {}, 'theme=dark; auth-key=s3cret')

      assert.equal(response.status, 200)
    })
  })

  describe('pages', () => {
    it('are authorized by the cookie only', () => {
      assert.equal(getIsAuthorized(pageContext()), false)
      assert.equal(getIsAuthorized(pageContext('auth-key=wrong')), false)
      assert.equal(getIsAuthorized(pageContext('auth-key=s3cret')), true)
    })
  })
})
