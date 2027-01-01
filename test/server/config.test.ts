import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

// What the environment sets, for a configuration to be laid over
process.env.ME_CONFIG_MONGODB_URL = 'mongodb://localhost/fromEnvironment'
process.env.ME_CONFIG_OPTIONS_NO_DELETE = 'true'
process.env.ME_CONFIG_OPTIONS_DOCUMENTS_PER_PAGE = '25'
for (const name of ['ENABLED', 'KEY', 'PASSWORD']) {
  delete process.env[`ME_CONFIG_AUTH_COOKIE_${name}`]
  delete process.env[`ME_CONFIG_AUTH_COOKIE_${name}_FILE`]
}

const { default: config, configure } = await import('@/server/config')

describe('configure', () => {
  it('keeps what the configuration leaves out', () => {
    configure({ mongodb: { admin: true }, options: { readOnly: true } })

    assert.equal(config.mongodb.admin, true)
    assert.equal(config.mongodb.connectionString, 'mongodb://localhost/fromEnvironment')
    assert.equal(config.mongodb.connectionOptions.maxPoolSize, 4)
    assert.equal(config.options.readOnly, true)
    assert.equal(config.options.noDelete, true)
  })

  it('asks for the given password under the default cookie name', () => {
    configure({ options: { auth: { enabled: true, authCookiePassword: 's3cret' } } })

    assert.deepEqual(config.options.auth, { enabled: true, authCookieKey: 'mongo-solid-key', authCookiePassword: 's3cret' })
  })

  it('takes a list of connections in place of the connection of the environment', () => {
    const connections = [
      { connectionName: 'a', connectionString: 'mongodb://a/x' },
      { connectionName: 'b', connectionString: 'mongodb://b/y' }
    ]

    configure({ mongodb: connections })

    assert.deepEqual(config.mongodb, connections)
  })

  it('reads documentsPerPage from the environment and allows overriding it', () => {
    assert.equal(config.options.documentsPerPage, 25)

    configure({ options: { documentsPerPage: 50 } })
    assert.equal(config.options.documentsPerPage, 50)
  })

  it('does not reach the prototype of every object', () => {
    configure(JSON.parse('{ "__proto__": { "polluted": true } }'))

    assert.equal(({} as { polluted?: boolean }).polluted, undefined)
  })
})
