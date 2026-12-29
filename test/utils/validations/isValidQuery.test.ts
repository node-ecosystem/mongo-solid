import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import isValidQuery from '@/utils/validations/isValidQuery'

describe('isValidQuery', () => {
  for (const query of [
    '{}',
    '{testItem: 1}',
    '{ age: { $gt: 1 } }',
    '{ $or: [{ a: 1 }, { b: { $in: [1, 2] } }] }',
    '{ _id: ObjectId("4fb1299686a989240b000001") }',
    '{ date: ISODate("2020-01-01") }',
    '{ count: NumberLong("12") }',
    '{ name: /ab+/i }',
    // A parenthesis inside a string is not a function call
    '{ name: { $regex: "foo(" } }'
  ]) {
    it(`accepts ${query}`, async () => {
      assert.deepEqual(await isValidQuery(query), {})
    })
  }

  const invalid: [query: string, error: string | RegExp][] = [
    ['', 'Empty'],
    [' '.repeat(3), 'Empty'],
    ['[]', 'Not an object'],
    ['1', 'Not an object'],
    ['{ age: { $foo: 1 } }', 'Invalid operator: "$foo" in age'],
    ['{ _id: ObjectId("nope") }', 'Invalid ObjectId: "nope"'],
    ['{ date: ISODate("garbage") }', 'Invalid ISODate: "garbage"'],
    ['{ count: NumberLong("1.5") }', 'Invalid NumberLong: "1.5"'],
    ['{ value: Foo(1) }', 'Unrecognized type: "Foo"'],
    ['{ value:', /Unexpected token/]
  ]

  for (const [query, error] of invalid) {
    it(`rejects ${JSON.stringify(query)}`, async () => {
      const result = await isValidQuery(query)

      if (typeof error === 'string') assert.equal(result.error, error)
      else assert.match(result.error!, error)
    })
  }
})
