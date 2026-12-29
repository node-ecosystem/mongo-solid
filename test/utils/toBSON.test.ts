import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { Binary, BSONSymbol, Code, Decimal128, Int32, Long, MaxKey, MinKey, ObjectId, Timestamp, UUID } from 'mongodb'

import toBSON from '@/utils/toBSON'

import { canonical } from '../helpers/bson.ts'

describe('toBSON', () => {
  const cases: [type: string, input: string, expected: unknown][] = [
    ['native JS types', '{test: true, "s": "hello", i: -99.44, n: 1}', { test: true, s: 'hello', i: -99.44, n: 1 }],
    ['ObjectId', '{_id: ObjectId("4fb1299686a989240b000001")}', { _id: new ObjectId('4fb1299686a989240b000001') }],
    [
      'ISODate and Date',
      '{date: ISODate("2017-02-11T00:00:00Z"), date2: new Date("2017-02-11T00:00:00Z")}',
      { date: new Date('2017-02-11T00:00:00Z'), date2: new Date('2017-02-11T00:00:00Z') }
    ],
    ['Timestamp', '{ts: Timestamp(100, 5), ts2: Timestamp()}', { ts: new Timestamp({ t: 100, i: 5 }), ts2: new Timestamp({ t: 0, i: 0 }) }],
    ['Symbol', '{symbol: Symbol("test")}', { symbol: new BSONSymbol('test') }],
    ['MinKey and MaxKey', '{min: MinKey(), max: MaxKey()}', { min: new MinKey(), max: new MaxKey() }],
    ['BinData', '{bin: BinData(80, "dGVzdA==")}', { bin: new Binary(Buffer.from('test'), 80) }],
    ['UUID', '{uuid: UUID("0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b")}', { uuid: new UUID('0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b') }],
    [
      'number wrappers',
      '{long: NumberLong("9007199254740993"), int: NumberInt(5), decimal: NumberDecimal("1.5")}',
      { long: Long.fromString('9007199254740993'), int: new Int32(5), decimal: Decimal128.fromString('1.5') }
    ],
    ['Code', '{code: Code("function() { x; }")}', { code: new Code('function() { x; }') }],
    ['RegExp literals', '{name: /ab+c/i}', { name: /ab+c/i }],
    ['aggregation pipelines', '[{$match: {testItem: 1}}]', [{ $match: { testItem: 1 } }]]
  ]

  for (const [type, input, expected] of cases) {
    it(`converts ${type}`, async () => {
      assert.deepEqual(canonical(await toBSON(input)), canonical(expected))
    })
  }

  it('generates an id for an empty ObjectId()', async () => {
    const { _id } = canonical(await toBSON('{_id: ObjectId()}'))

    assert.match(_id.$oid, /^[\da-f]{24}$/)
  })

  it('converts DBRef, with and without a database', async () => {
    const result = canonical(await toBSON('{ref: DBRef("coll", "579e18580bddc20700502419"), ref2: DBRef("coll", "579e18580bddc20700502419", "db")}'))

    assert.deepEqual(result, {
      ref: { $ref: 'coll', $id: '579e18580bddc20700502419' },
      ref2: { $ref: 'coll', $id: '579e18580bddc20700502419', $db: 'db' }
    })
  })

  for (const input of ['', '{testItem:1', 'not a document']) {
    it(`rejects invalid syntax: ${JSON.stringify(input)}`, async () => {
      await assert.rejects(async () => toBSON(input))
    })
  }

  // Documents and queries typed in the UI reach this parser as-is: it must build values, never run code
  for (const input of [
    '{a: process.env}',
    '{a: require("fs")}',
    '{a: (() => 1)()}',
    '{a: eval("1")}',
    '{a: constructor.constructor("return 1")()}'
  ]) {
    it(`does not evaluate ${input} as JavaScript`, async () => {
      await assert.rejects(async () => toBSON(input))
    })
  }
})
