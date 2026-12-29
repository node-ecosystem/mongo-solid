import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { type Document, ObjectId } from 'mongodb'

import { generateCollectionJson } from '@/server/utils/generateCollectionJson'

import { fakeCursor } from '../../helpers/fakeMongo.ts'
import { readText } from '../../helpers/readText.ts'

const toJson = (docs: Document[]) => readText(generateCollectionJson(fakeCursor(docs)))

describe('generateCollectionJson', () => {
  it('writes the documents as a JSON array of Extended JSON', async () => {
    const json = await toJson([
      {
        dateObject: new Date(Date.UTC(2017, 1, 11)),
        objectId: new ObjectId('589f79826ea20d18e06b1c36'),
        someValue: 'someValue',
        nestedObject: { level1: { level2: 2 } }
      },
      { someString: '))))' }
    ])

    assert.deepEqual(JSON.parse(json), [
      {
        dateObject: { $date: '2017-02-11T00:00:00Z' },
        objectId: { $oid: '589f79826ea20d18e06b1c36' },
        someValue: 'someValue',
        nestedObject: { level1: { level2: 2 } }
      },
      { someString: '))))' }
    ])
  })

  it('writes an empty array for an empty collection', async () => {
    assert.equal(await toJson([]), '[]')
  })
})
