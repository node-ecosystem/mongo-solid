import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { Binary, ObjectId, UUID } from 'mongodb'

import getColumnsAndSetDocs from '@/utils/mappers/getColumnsAndSetDocs'

describe('getColumnsAndSetDocs', () => {
  it('lists every field once, underscore fields first, both groups sorted', () => {
    const { columns } = getColumnsAndSetDocs([
      { _id: new ObjectId(), b: 1, a: 2 },
      { _id: new ObjectId(), c: 3, _z: 1, a: 4 }
    ])

    assert.deepEqual(columns, ['_id', '_z', 'a', 'b', 'c'])
  })

  it('converts the values for display', () => {
    const { docs } = getColumnsAndSetDocs([{ _id: new ObjectId('4fb1299686a989240b000001'), when: new Date(Date.UTC(2017, 1, 11)), count: 2 }])

    assert.equal(docs[0]._id, '4fb1299686a989240b000001')
    assert.equal(docs[0].when, '2017-02-11T00:00:00.000Z')
    assert.equal(docs[0].count, 2)
  })

  // The id is sent back as a string to delete or open the document: without the subtype a UUID could not be rebuilt
  it('keeps the binary subtype of the id', () => {
    const { docs } = getColumnsAndSetDocs([
      { _id: new UUID('0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b') },
      { _id: new ObjectId() }
    ])

    assert.equal(docs[0]._id, '0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b')
    assert.equal(docs[0].sub_type, Binary.SUBTYPE_UUID)
    assert.equal(docs[1].sub_type, undefined)
  })

  // Aggregations such as $group with _id: null return rows like these
  it('accepts rows without an id', () => {
    const { columns, docs } = getColumnsAndSetDocs([{ _id: null, total: 3 }, { total: 4 }])

    assert.deepEqual(columns, ['_id', 'total'])
    assert.deepEqual(docs.map(({ total }) => total), [3, 4])
  })
})
