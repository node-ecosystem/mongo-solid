import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import { Decimal128, type Document, MinKey, ObjectId, Timestamp, UUID } from 'mongodb'

import api from '@/server/api'
import apiRoutes from '@/server/apiRoutes'
import { generateCollectionCsv } from '@/server/utils/generateCollectionCsv'
import { generateCollectionJson } from '@/server/utils/generateCollectionJson'
import { generateCollectionNdjson } from '@/server/utils/generateCollectionNdjson'

import { canonical } from '../../helpers/bson.ts'
import { fakeCursor, installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'
import { readText } from '../../helpers/readText.ts'

const target = { database: 'testdb', collection: 'test/items' }

const jsonFile = (content: string) => new File([content], 'items.json', { type: 'application/json' })
const csvFile = (content: string) => new File([content], 'items.csv', { type: 'text/csv' })
// Browsers give no type to .ndjson and .jsonl files
const ndjsonFile = (content: string, name = 'items.ndjson') => new File([content], name)

const importFile = async (file: File) => {
  const calls = installFakeMongo()
  const result = await api.collectionImport({ ...target, file })
  return { result, calls, inserted: calls[0].args[0] as Document[] }
}

describe('collectionImport', () => {
  afterEach(uninstallFakeMongo)

  describe('of a JSON file', () => {
    it('inserts the documents of an array with their BSON types', async () => {
      const file = jsonFile('[{"_id":{"$oid":"589f79826ea20d18e06b1c36"},"when":{"$date":"2017-02-11T00:00:00Z"}},{"testItem":1}]')

      const { result, calls, inserted } = await importFile(file)

      assert.deepEqual(result, { insertedCount: 2 })
      assert.deepEqual(calls.map(({ method }) => method), ['insertMany'])
      assert.deepEqual(
        canonical(inserted),
        canonical([{ _id: new ObjectId('589f79826ea20d18e06b1c36'), when: new Date(Date.UTC(2017, 1, 11)) }, { testItem: 1 }])
      )
    })

    it('reads an array that spans several lines', async () => {
      const { inserted } = await importFile(jsonFile(JSON.stringify([{ testItem: 1 }, { testItem: 2 }], null, 2)))

      assert.deepEqual(inserted, [{ testItem: 1 }, { testItem: 2 }])
    })

    it('reads a file holding one array per line', async () => {
      const { inserted } = await importFile(jsonFile('[{"testItem":1}]\n[{"testItem":2},{"testItem":3}]\n'))

      assert.deepEqual(inserted, [{ testItem: 1 }, { testItem: 2 }, { testItem: 3 }])
    })
  })

  describe('of an NDJSON file', () => {
    for (const name of ['items.ndjson', 'items.jsonl', 'ITEMS.NDJSON']) {
      it(`inserts one document per line of ${name}`, async () => {
        const file = ndjsonFile('{"_id":{"$oid":"589f79826ea20d18e06b1c36"},"when":{"$date":"2017-02-11T00:00:00Z"}}\n{"testItem":1}\n', name)

        const { result, inserted } = await importFile(file)

        assert.deepEqual(result, { insertedCount: 2 })
        assert.deepEqual(
          canonical(inserted),
          canonical([{ _id: new ObjectId('589f79826ea20d18e06b1c36'), when: new Date(Date.UTC(2017, 1, 11)) }, { testItem: 1 }])
        )
      })
    }

    it('ignores blank lines and Windows line endings', async () => {
      const { inserted } = await importFile(ndjsonFile('{"testItem":1}\r\n\r\n{"testItem":2}\r\n'))

      assert.deepEqual(inserted, [{ testItem: 1 }, { testItem: 2 }])
    })

    it('reads a single document', async () => {
      const { inserted } = await importFile(ndjsonFile('{"testItem":1}'))

      assert.deepEqual(inserted, [{ testItem: 1 }])
    })

    // On its way through a multipart body a file without a type becomes application/octet-stream
    it('is recognised when uploaded through the API', async () => {
      const calls = installFakeMongo()
      const body = new FormData()
      body.append('database', target.database)
      body.append('collection', target.collection)
      body.append('file', ndjsonFile('{"testItem":1}\n{"testItem":2}\n'))

      const response = await apiRoutes.request('/collectionImport', { method: 'POST', body })

      assert.equal(response.status, 200)
      assert.deepEqual(await response.json(), { insertedCount: 2 })
      assert.deepEqual(calls[0].args[0], [{ testItem: 1 }, { testItem: 2 }])
    })
  })

  describe('of a CSV file', () => {
    // Windows with Excel installed gives this type to .csv files
    it('recognises the file by its extension when its type is not the one of CSV', async () => {
      const file = new File(['testItem,name\n1,x\n'], 'items.csv', { type: 'application/vnd.ms-excel' })

      const { inserted } = await importFile(file)

      assert.deepEqual(inserted, [{ testItem: 1, name: 'x' }])
    })
  })

  describe('of an export', () => {
    const docs = [
      {
        _id: new ObjectId('589f79826ea20d18e06b1c36'),
        text: 'he said "hi", ok\nbye',
        empty: '',
        nothing: null,
        nested: { level1: { level2: 2 } },
        list: [1, { a: 2 }],
        when: new Date(Date.UTC(2017, 1, 11)),
        flag: true,
        price: 9.5,
        key: new MinKey(),
        uuid: new UUID('0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b'),
        timestamp: new Timestamp({ t: 100, i: 5 }),
        decimal: Decimal128.fromString('1.5')
      },
      { _id: new ObjectId('589f79826ea20d18e06b1c37'), onlyHere: 'x', emptyObject: {} }
    ]

    const exports: [format: string, toFile: () => Promise<File>][] = [
      ['JSON', async () => jsonFile(await readText(generateCollectionJson(fakeCursor(docs))))],
      ['NDJSON', async () => ndjsonFile(await readText(generateCollectionNdjson(fakeCursor(docs))))],
      ['CSV', async () => csvFile(await readText(generateCollectionCsv(fakeCursor(docs))))]
    ]

    for (const [format, toFile] of exports) {
      it(`reads back what the ${format} export writes`, async () => {
        const { inserted } = await importFile(await toFile())

        assert.deepEqual(canonical(inserted), canonical(docs))
      })
    }
  })

  const refused: [reason: string, file: File | undefined][] = [
    ['a missing file', undefined],
    ['a file that is neither JSON nor CSV', new File(['x'], 'items.txt', { type: 'text/plain' })],
    ['a file of unknown type and extension', new File(['{"testItem":1}'], 'items')],
    ['an empty file', csvFile('')],
    ['JSON that cannot be parsed', jsonFile('[{"testItem":')],
    ['a JSON array holding something else than documents', jsonFile('[{"testItem":1}, 2]')],
    ['a JSON file without documents', jsonFile('[]')],
    ['NDJSON with a line that cannot be parsed', ndjsonFile('{"testItem":1}\n{"testItem":\n')],
    ['NDJSON with a line that is not a document', ndjsonFile('{"testItem":1}\n"text"\n')],
    ['a CSV file with only its header', csvFile('testItem,name\n')]
  ]

  for (const [reason, file] of refused) {
    it(`answers 400 for ${reason} and inserts nothing`, async (t) => {
      t.mock.method(console, 'error', () => {})
      const calls = installFakeMongo()

      await assert.rejects(() => api.collectionImport({ ...target, file: file as File }), { status: 400 })

      assert.deepEqual(calls, [])
    })
  }

  it('answers 404 for an unknown collection', async () => {
    installFakeMongo()

    await assert.rejects(() => api.collectionImport({ ...target, collection: 'nope', file: jsonFile('[{"testItem":1}]') }), { status: 404 })
  })
})
