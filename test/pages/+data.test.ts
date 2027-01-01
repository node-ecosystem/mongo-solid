import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import type { PageContextServer } from 'vike-lite'

import { installFakeMongo, uninstallFakeMongo } from '../helpers/fakeMongo.ts'

// The configuration is read once, when the modules are first imported: set it up, then import them
process.env.NODE_ENV = 'production'
process.env.ME_CONFIG_AUTH_COOKIE_ENABLED = 'true'
process.env.ME_CONFIG_AUTH_COOKIE_KEY = 'auth-key'
process.env.ME_CONFIG_AUTH_COOKIE_PASSWORD = 's3cret'
process.env.ME_CONFIG_MONGODB_URL = 'mongodb://user:db-s3cret@host/db'

const { data } = await import('@/pages/+data')

const SECRETS = ['s3cret', 'auth-key', 'db-s3cret']

const getData = (cookie?: string) => {
  const pageContext = { headers: new Headers(cookie ? { cookie } : {}) } as unknown as PageContextServer<DataCumulative>
  return data(pageContext)
}

// This data is embedded in the HTML of the page, for whoever asks for it
describe('data of every page', () => {
  afterEach(uninstallFakeMongo)

  it('holds no secret for a visitor who is not logged in', async () => {
    const pageData = await getData()

    assert.equal(pageData.isAuthorized, false)
    for (const secret of SECRETS) assert.ok(!JSON.stringify(pageData).includes(secret), `"${secret}" is in the page data`)
  })

  it('holds no secret for a logged-in visitor either', async () => {
    installFakeMongo()

    const pageData = await getData('auth-key=s3cret')

    assert.equal(pageData.isAuthorized, true)
    assert.deepEqual(pageData.databases, ['testdb'])
    for (const secret of SECRETS) assert.ok(!JSON.stringify(pageData).includes(secret), `"${secret}" is in the page data`)
  })

  // An allow-list: a setting added to the configuration later is not sent unless it is listed here
  it('sends only the options the interface uses', async () => {
    const { options } = await getData()

    assert.deepEqual(Object.keys(options).toSorted((a, b) => a.localeCompare(b)), ['auth', 'gridFSEnabled', 'noDelete', 'noExport', 'readOnly', 'useOidcAuth', 'useSignInForm'])
    assert.deepEqual(options.auth, { enabled: true })
  })
})
