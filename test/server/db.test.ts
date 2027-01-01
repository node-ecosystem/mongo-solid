import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, mock } from 'node:test'

import { MongoClient } from 'mongodb'

import config from '@/server/config'
import { connectClient, getDb } from '@/server/db'

type Databases = { [database: string]: string[] }

const fakeClient = (defaultDatabase: string, databases: Databases) => ({
  db: (name = defaultDatabase) => ({
    databaseName: name,
    listCollections: () => ({ toArray: async () => databases[name].map((collection) => ({ name: collection })) }),
    admin: () => ({ listDatabases: async () => ({ databases: Object.keys(databases).map((database) => ({ name: database })) }) })
  })
})

const originalConnections = config.mongodb
const setConnections = (mongodb: unknown) => {
  (config as { mongodb: unknown }).mongodb = mongodb
}

describe('connectClient', () => {
  // What each host of a connection string serves; any other host refuses the connection
  let hosts: { [host: string]: Databases }
  let connect: ReturnType<typeof mock.method>

  beforeEach(() => {
    hosts = {
      hosta: { sales: ['b2', 'B1', 'a3'], archive: ['old'] },
      hostb: { orders: ['items'] }
    }
    connect = mock.method(MongoClient, 'connect', async (connectionString: string) => {
      const { hostname, pathname } = new URL(connectionString)
      if (!hosts[hostname]) throw new Error('connect ECONNREFUSED')
      return fakeClient(pathname.slice(1), hosts[hostname])
    })
  })

  afterEach(() => {
    mock.restoreAll()
    setConnections(originalConnections)
    Reflect.deleteProperty(globalThis, 'mongo')
  })

  it('exposes the database of the connection string with its collections sorted', async () => {
    setConnections({ connectionString: 'mongodb://hosta/sales' })

    await connectClient()

    assert.deepEqual(globalThis.mongo.databases, ['sales'])
    assert.deepEqual(globalThis.mongo.collections, { sales: ['a3', 'B1', 'b2'] })
  })

  it('exposes every database of the server when admin is on', async () => {
    setConnections({ connectionString: 'mongodb://hosta/sales', admin: true })

    await connectClient()

    assert.deepEqual(globalThis.mongo.databases, ['archive', 'sales'])
  })

  // With several connections two servers may hold a database of the same name
  it('prefixes the databases with the name of their connection when there are several', async () => {
    setConnections([
      { connectionString: 'mongodb://hosta/sales', connectionName: 'primary' },
      { connectionString: 'mongodb://hostb/orders' }
    ])

    await connectClient()

    assert.deepEqual(globalThis.mongo.databases, ['connection1_orders', 'primary_sales'])
    assert.deepEqual(globalThis.mongo.collections.connection1_orders, ['items'])
  })

  // The lists are those of each connection, and name databases without the prefix
  it('hides the databases left out by the whitelist or named by the blacklist', async () => {
    setConnections([
      { connectionString: 'mongodb://hosta/sales', connectionName: 'a', admin: true, whitelist: ['sales'] },
      { connectionString: 'mongodb://hostb/orders', connectionName: 'b', blacklist: ['orders'] }
    ])

    await connectClient()

    assert.deepEqual(globalThis.mongo.databases, ['a_sales'])
  })

  // A database about to be created is not listed, and neither is a hidden one
  it('does not open a hidden database by its name', async () => {
    setConnections({ connectionString: 'mongodb://hosta/sales', admin: true, blacklist: ['archive'] })

    await connectClient()

    assert.throws(() => getDb('archive'), { status: 403 })
    assert.equal(getDb('created').databaseName, 'created')
  })

  it('connects once, then only refreshes the databases and collections', async () => {
    setConnections({ connectionString: 'mongodb://hosta/sales' })

    await connectClient()
    hosts.hosta.sales.push('created')
    await connectClient()

    assert.equal(connect.mock.callCount(), 1)
    assert.deepEqual(globalThis.mongo.collections.sales, ['a3', 'B1', 'b2', 'created'])
  })

  // Else every retry would leave the clients of the reachable servers behind
  it('closes the clients it opened when another connection fails', async () => {
    const close = mock.fn(async () => {})
    connect.mock.mockImplementation(async (connectionString: string) => {
      if (connectionString.includes('down')) throw new Error('connect ECONNREFUSED')
      return { ...fakeClient('sales', hosts.hosta), close }
    })
    mock.method(console, 'error', () => {})
    setConnections([{ connectionString: 'mongodb://hosta/sales' }, { connectionString: 'mongodb://down/db' }])

    await assert.rejects(connectClient, /ECONNREFUSED/)

    assert.equal(close.mock.callCount(), 1)
  })

  it('refuses a connection without a connection string', async () => {
    setConnections({ connectionString: undefined })

    await assert.rejects(connectClient, /Missing connectionString for connection 0/)
  })

  for (const connectionString of ['mongodb://user:s3cret@down:27017/db', 'mongodb+srv://user:s3cret@down.example.com/db']) {
    it(`does not log the password of ${connectionString} when the connection fails`, async () => {
      const logged = mock.method(console, 'error', () => {})
      setConnections({ connectionString })

      await assert.rejects(connectClient, /ECONNREFUSED/)

      const output = logged.mock.calls.flatMap(({ arguments: args }) => args).join(' ')
      assert.match(output, /user:\*{4}@down/)
      assert.ok(!output.includes('s3cret'))
    })
  }
})
