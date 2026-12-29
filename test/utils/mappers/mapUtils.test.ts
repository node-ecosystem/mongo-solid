import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { BSON, Code, DBRef, Decimal128, Long, MaxKey, MinKey, ObjectId, UUID } from 'mongodb'

import { bytesToSize, docToString } from '@/utils/mappers/mapUtils'

const toString = (value: unknown) => docToString(value as Parameters<typeof docToString>[0])

describe('docToString', () => {
  const objectId = new ObjectId('57b80f922128ccef64333288')

  const cases: [type: string, input: unknown, expected: unknown][] = [
    ['ObjectId', objectId, '57b80f922128ccef64333288'],
    ['Date', new Date(Date.UTC(2017, 1, 11)), '2017-02-11T00:00:00.000Z'],
    ['Long', Long.fromString('9007199254740993'), '9007199254740993'],
    ['Decimal128', Decimal128.fromString('1.5'), '1.5'],
    ['MinKey', new MinKey(), 'MinKey'],
    ['MaxKey', new MaxKey(), 'MaxKey'],
    ['Code', new Code('function() { x; }'), 'function() { x; }'],
    ['DBRef', new DBRef('coll', objectId), 'coll,57b80f922128ccef64333288'],
    ['DBRef with a database', new DBRef('coll', objectId, 'db'), 'coll,57b80f922128ccef64333288,db']
  ]

  for (const [type, input, expected] of cases) {
    it(`converts ${type}`, () => {
      assert.equal(toString(input), expected)
    })
  }

  it('converts a UUID as the driver returns it', () => {
    const uuid = '0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b'
    const { stored } = BSON.deserialize(BSON.serialize({ stored: new UUID(uuid) }))

    assert.equal(toString(stored), uuid)
  })

  it('leaves values that are not BSON types untouched', () => {
    for (const value of ['text', 42, true, null, undefined]) {
      assert.equal(toString(value), value)
    }
    assert.deepEqual(toString({}), {})
  })

  it('converts nested documents and arrays', () => {
    const result = toString({ nested: { id: objectId, name: 'x' }, list: [objectId, 1, { id: objectId }] })

    assert.deepEqual(result, {
      nested: { id: '57b80f922128ccef64333288', name: 'x' },
      list: ['57b80f922128ccef64333288', 1, { id: '57b80f922128ccef64333288' }]
    })
  })
})

describe('bytesToSize', () => {
  const cases: [bytes: number | undefined, expected: string][] = [
    [undefined, '0 Bytes'],
    [0, '0 Bytes'],
    [-1, '0 Bytes'],
    [1023, '1023 Bytes'],
    [1024, '1 KB'],
    [1536, '1.50 KB'],
    [1_500_000, '1.43 MB'],
    [1024 ** 4, '1 TB']
  ]

  for (const [bytes, expected] of cases) {
    it(`formats ${bytes} as ${expected}`, () => {
      assert.equal(bytesToSize(bytes), expected)
    })
  }
})
