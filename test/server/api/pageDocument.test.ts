import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import api from '@/server/api'

import { installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'

describe('pageDocument', () => {
  afterEach(uninstallFakeMongo)

  // The page of a collection and the exports refuse it: paging through the API has to as well
  it('refuses a pipeline which reaches a hidden database', async () => {
    const calls = installFakeMongo()
    globalThis.mongo.clients[0].info = { blacklist: ['secret'] } as unknown as ClientInfo['info']

    await assert.rejects(api.pageDocument({
      database: 'testdb',
      collection: 'test/items',
      aggregate: 'true',
      query: '[{$unionWith: {db: "secret", coll: "items"}}]'
    }), { status: 403 })

    assert.deepEqual(calls, [])
  })
})
