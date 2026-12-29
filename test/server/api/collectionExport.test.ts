import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import { ObjectId } from 'mongodb'

import api from '@/server/api'

import { installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'

const target = { database: 'testdb', collection: 'test/items' }
const docs = [{ _id: new ObjectId('4fb1299686a989240b000001'), testItem: 1 }]

afterEach(uninstallFakeMongo)

describe('collectionExport', () => {
  it('downloads the documents as a JSON array', async () => {
    installFakeMongo({ docs })

    const response = await api.collectionExport({ ...target, query: {} })

    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-disposition')!, /^attachment/)
    assert.match(response.headers.get('content-type')!, /^application\/json/)
    assert.deepEqual(await response.json(), [{ _id: { $oid: '4fb1299686a989240b000001' }, testItem: 1 }])
  })
})

describe('collectionExportCsv', () => {
  it('downloads the documents as CSV', async () => {
    installFakeMongo({ docs })

    const response = await api.collectionExportCsv({ ...target, query: {} })

    assert.equal(response.status, 200)
    assert.match(response.headers.get('content-disposition')!, /^attachment/)
    assert.match(response.headers.get('content-type')!, /^text\/csv/)
    assert.equal(await response.text(), '_id,testItem\n"{""$oid"":""4fb1299686a989240b000001""}",1\n')
  })
})

for (const name of ['collectionExport', 'collectionExportCsv'] as const) {
  describe(`${name} of a search`, () => {
    it('exports the documents matching it, in its order', async () => {
      const calls = installFakeMongo({ docs })

      const response = await api[name]({ ...target, query: { key: 'testItem', value: '1', type: 'N', sort: '-testItem' } })
      await response.text()

      const [filter, options] = calls.find(({ method }) => method === 'find')!.args
      assert.deepEqual(filter, { testItem: 1 })
      assert.deepEqual(options.sort, { testItem: -1 })
    })

    it('exports the result of an aggregation', { todo: 'the pipeline is passed to find() as a filter, which the driver rejects' }, async () => {
      const calls = installFakeMongo({ docs })

      const response = await api[name]({ ...target, query: { aggregate: 'true', query: '[{$match:{testItem:1}}]' } })
      await response.text()

      const filters = calls.filter(({ method }) => method === 'find').map(({ args }) => args[0])
      assert.deepEqual(filters.filter((filter) => Array.isArray(filter)), [])
    })
  })
}
