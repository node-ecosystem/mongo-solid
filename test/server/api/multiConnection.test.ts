import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import api from '@/server/api'

import { type FakeCall, installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'

// With several connections a database is listed as <connection>_<database>: that name exists
// on no server, and the database may be on any of the clients, not only on the first one.
describe('several connections', () => {
  let calls: FakeCall[]

  beforeEach(() => {
    calls = installFakeMongo(
      { connectionName: 'primary', database: 'sales', collections: ['items'] },
      { connectionName: 'secondary', database: 'orders', collections: ['items'] }
    )
  })

  afterEach(uninstallFakeMongo)

  const targets = [
    { listed: 'primary_sales', connection: 'primary', database: 'sales' },
    { listed: 'secondary_orders', connection: 'secondary', database: 'orders' }
  ]

  for (const { listed, connection, database } of targets) {
    it(`writes to ${listed} through the ${connection} connection`, async () => {
      await api.documentCreate({ database: listed, collection: 'items', doc: '{added: true}' })

      assert.deepEqual(
        calls.map((call) => ({ connection: call.connection, database: call.database, method: call.method })),
        [{ connection, database, method: 'insertOne' }]
      )
    })

    it(`reads from ${listed} through the ${connection} connection`, async () => {
      const response = await api.collectionExport({ database: listed, collection: 'items', query: {} })
      await response.text()

      assert.deepEqual(
        calls.map((call) => ({ connection: call.connection, database: call.database, method: call.method })),
        [{ connection, database, method: 'find' }]
      )
    })
  }
})
