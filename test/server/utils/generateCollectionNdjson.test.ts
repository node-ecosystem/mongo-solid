import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { type Document, ObjectId } from 'mongodb'

import { generateCollectionNdjson } from '@/server/utils/generateCollectionNdjson'

import { fakeCursor } from '../../helpers/fakeMongo.ts'
import { readText } from '../../helpers/readText.ts'

const toNdjson = (docs: Document[]) => readText(generateCollectionNdjson(fakeCursor(docs)))

describe('generateCollectionNdjson', () => {
  it('writes one Extended JSON document per line', async () => {
    const ndjson = await toNdjson([
      { _id: new ObjectId('589f79826ea20d18e06b1c36'), when: new Date(Date.UTC(2017, 1, 11)), nested: { level: 2 } },
      { someValue: 'x' }
    ])

    assert.equal(ndjson, '{"_id":{"$oid":"589f79826ea20d18e06b1c36"},"when":{"$date":"2017-02-11T00:00:00Z"},"nested":{"level":2}}\n{"someValue":"x"}\n')
  })

  // A raw line break would split the document in two for whoever reads the file
  it('keeps a document with line breaks in its text on a single line', async () => {
    const ndjson = await toNdjson([{ text: 'first\nsecond\r\nthird' }])

    assert.deepEqual(ndjson.split('\n'), [String.raw`{"text":"first\nsecond\r\nthird"}`, ''])
  })

  it('writes nothing for an empty collection', async () => {
    assert.equal(await toNdjson([]), '')
  })
})
