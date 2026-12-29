import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { Binary, ObjectId, UUID } from 'mongodb'

import buildId from '@/utils/mappers/buildId'

describe('buildId', () => {
  it('builds an ObjectId from its 24 hex characters', () => {
    const _id = buildId('4fb1299686a989240b000001', undefined)

    assert.ok(_id instanceof ObjectId)
    assert.equal(_id.toHexString(), '4fb1299686a989240b000001')
  })

  it('builds a UUID when the subtype says so', () => {
    const uuid = '0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b'
    const _id = buildId(uuid, Binary.SUBTYPE_UUID)

    assert.ok(_id instanceof Binary)
    assert.equal(_id.sub_type, Binary.SUBTYPE_UUID)
    assert.deepEqual(_id.buffer, new UUID(uuid).buffer)
  })

  for (const [input, expected] of [['0', 0], ['-1', -1], ['1.5', 1.5], [42, 42]] as const) {
    it(`builds the number ${expected} from ${JSON.stringify(input)}`, () => {
      assert.equal(buildId(input, undefined), expected)
    })
  }

  // Not a number as the document list would write it, so it can only be a string id
  for (const input of ['custom-id', '1e3', '007', '0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b']) {
    it(`keeps ${JSON.stringify(input)} as a string id`, () => {
      assert.equal(buildId(input, undefined), input)
    })
  }
})
