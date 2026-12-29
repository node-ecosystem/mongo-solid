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
    assert.equal(response.headers.get('content-disposition'), 'attachment; filename="test/items.json"')
    assert.match(response.headers.get('content-type')!, /^application\/json/)
    assert.deepEqual(await response.json(), [{ _id: { $oid: '4fb1299686a989240b000001' }, testItem: 1 }])
  })
})

describe('collectionExportNdjson', () => {
  it('downloads the documents as NDJSON', async () => {
    installFakeMongo({ docs })

    const response = await api.collectionExportNdjson({ ...target, query: {} })

    assert.equal(response.status, 200)
    // Browsers give .ndjson files no type: the import recognises them by this extension
    assert.equal(response.headers.get('content-disposition'), 'attachment; filename="test/items.ndjson"')
    assert.match(response.headers.get('content-type')!, /^application\/x-ndjson/)
    assert.equal(await response.text(), '{"_id":{"$oid":"4fb1299686a989240b000001"},"testItem":1}\n')
  })
})

describe('collectionExportCsv', () => {
  it('downloads the documents as CSV', async () => {
    installFakeMongo({ docs })

    const response = await api.collectionExportCsv({ ...target, query: {} })

    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-disposition'), 'attachment; filename="test/items.csv"')
    assert.match(response.headers.get('content-type')!, /^text\/csv/)
    assert.equal(await response.text(), '_id,testItem\n"{""$oid"":""4fb1299686a989240b000001""}",1\n')
  })
})

for (const name of ['collectionExport', 'collectionExportNdjson', 'collectionExportCsv'] as const) {
  describe(`${name} of a search`, () => {
    const exportSearch = async (query: QueryParameter) => {
      const calls = installFakeMongo({ docs })
      const response = await api[name]({ ...target, query })
      await response.text()
      return calls
    }

    it('exports the documents matching it, in its order', async () => {
      const calls = await exportSearch({ key: 'testItem', value: '1', type: 'N', sort: '-testItem' })

      const [filter, options] = calls.find(({ method }) => method === 'find')!.args
      assert.deepEqual(filter, { testItem: 1 })
      assert.deepEqual(options.sort, { testItem: -1 })
    })

    // The search carries the page being viewed: an export is not a page
    it('exports every matching document, not only the current page', async () => {
      const calls = await exportSearch({ query: '{testItem:1}', page: '2' })

      const [, options] = calls.find(({ method }) => method === 'find')!.args
      assert.equal(options.limit, undefined)
      assert.equal(options.skip, undefined)
    })

    // A pipeline is not a filter: find() rejects it when the cursor is read, after the download started
    it('exports the result of an aggregation', async () => {
      const calls = await exportSearch({ aggregate: 'true', query: '[{$match:{testItem:1}}]', sort: '-testItem', page: '2' })

      assert.ok(calls.every(({ method }) => method === 'aggregate'))
      assert.deepEqual(calls[0].args[0], [{ $match: { testItem: 1 } }, { $sort: { testItem: -1 } }])
    })

    it('exports everything for an empty pipeline', async () => {
      const calls = await exportSearch({ aggregate: 'true', query: '[]' })

      assert.ok(calls.every(({ method }) => method === 'find'))
      assert.deepEqual(calls[0].args[0], {})
    })
  })
}
