import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { PageContextServer } from 'vike-lite'

// The configuration is read once, when the modules are first imported: set it up, then import them
process.env.NODE_ENV = 'production'
delete process.env.ME_CONFIG_AUTH_COOKIE_ENABLED
delete process.env.ME_CONFIG_AUTH_COOKIE_ENABLED_FILE

const { default: api } = await import('@/server/api')
const { default: apiRoutes } = await import('@/server/apiRoutes')
const { getIsAuthorized } = await import('@/utils/getIsAuthorized')

const post = (functionName: string, payload: unknown) => apiRoutes.request(`/${functionName}`, {
  method: 'POST',
  body: JSON.stringify(payload),
  headers: { 'content-type': 'application/json' }
})

// Pages and API have to agree: the interface is unusable when only one of them is open
describe('production without cookie authentication', () => {
  it('authorizes the pages without a cookie', () => {
    const pageContext = { headers: new Headers() } as unknown as PageContextServer

    assert.equal(getIsAuthorized(pageContext), true)
  })

  it('accepts API requests without a cookie', async (t) => {
    const handler = t.mock.method(api, 'documentCreate', async () => ({}))

    const response = await post('documentCreate', {})

    assert.equal(response.status, 200)
    assert.equal(handler.mock.callCount(), 1)
  })

  it('does not hand out a cookie on login', async () => {
    for (const payload of [{}, { password: 'anything' }]) {
      const response = await post('login', payload)

      assert.equal(response.status, 200)
      assert.equal(response.headers.get('set-cookie'), null)
    }
  })
})
