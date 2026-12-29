import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import { Decimal128, type Document, MinKey, ObjectId, Timestamp, UUID } from 'mongodb'

import api from '@/server/api'
import { generateCollectionCsv } from '@/server/utils/generateCollectionCsv'

import { canonical } from '../../helpers/bson.ts'
import { fakeCursor, installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'
import { readText } from '../../helpers/readText.ts'

const target = { database: 'testdb', collection: 'test/items' }

const jsonFile = (content: string) => new File([content], 'items.json', { type: 'application/json' })
const csvFile = (content: string) => new File([content], 'items.csv', { type: 'text/csv' })

const exportCsv = (docs: Document[]) => readText(generateCollectionCsv(fakeCursor(docs)))

describe('collectionImport', () => {
  afterEach(uninstallFakeMongo)

  it('inserts the documents of a JSON export with their BSON types', async () => {
    const calls = installFakeMongo()
    const file = jsonFile('[{"_id":{"$oid":"589f79826ea20d18e06b1c36"},"when":{"$date":"2017-02-11T00:00:00Z"}},{"testItem":1}]')

    const result = await api.collectionImport({ ...target, file })

    assert.deepEqual(result, { insertedCount: 2 })
    assert.deepEqual(calls.map(({ method }) => method), ['insertMany'])
    assert.deepEqual(
      canonical(calls[0].args[0]),
      canonical([{ _id: new ObjectId('589f79826ea20d18e06b1c36'), when: new Date(Date.UTC(2017, 1, 11)) }, { testItem: 1 }])
    )
  })

  it('reads back what the CSV export writes', async () => {
    const calls = installFakeMongo()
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

    await api.collectionImport({ ...target, file: csvFile(await exportCsv(docs)) })

    assert.deepEqual(canonical(calls[0].args[0]), canonical(docs))
  })

  const refused: [reason: string, file: File | undefined][] = [
    ['a missing file', undefined],
    ['a file that is neither JSON nor CSV', new File(['x'], 'items.txt', { type: 'text/plain' })],
    ['an empty file', csvFile('')],
    ['JSON that cannot be parsed', jsonFile('[{"testItem":')],
    ['JSON that is not an array of documents', jsonFile('{"testItem":1}')],
    ['a JSON file without documents', jsonFile('[]')],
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
