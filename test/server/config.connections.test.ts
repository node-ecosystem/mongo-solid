import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

process.env.ME_CONFIG_MONGODB_CONNECTIONS = JSON.stringify([
  {
    connectionName: 'local',
    connectionString: 'mongodb://localhost:27017',
    admin: true,
    blacklist: ['admin']
  },
  {
    connectionName: 'staging',
    connectionString: 'mongodb://staging.example.com:27017/shop'
  }
])
delete process.env.ME_CONFIG_MONGODB_CONNECTIONS_FILE

const { default: config } = await import('@/server/config')

describe('ME_CONFIG_MONGODB_CONNECTIONS', () => {
  it('loads a list of connections with defaults for omitted fields', () => {
    assert.ok(Array.isArray(config.mongodb))
    assert.deepEqual(config.mongodb, [
      {
        connectionName: 'local',
        connectionString: 'mongodb://localhost:27017',
        connectionOptions: { maxPoolSize: 4 },
        oauth: {},
        allowDiskUse: false,
        admin: true,
        awsDocumentDb: false,
        whitelist: [],
        blacklist: ['admin']
      },
      {
        connectionName: 'staging',
        connectionString: 'mongodb://staging.example.com:27017/shop',
        connectionOptions: { maxPoolSize: 4 },
        oauth: {},
        allowDiskUse: false,
        admin: false,
        awsDocumentDb: false,
        whitelist: [],
        blacklist: []
      }
    ])
  })
})
