import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { isValidAggregation } from '@/utils/validations/isValidAggregation'

describe('isValidAggregation', () => {
  for (const pipeline of [
    '[]',
    '[{$match: {testItem: 1}}]',
    '[{$match: {_id: ObjectId("4fb1299686a989240b000001")}}]',
    '[{$match: {date: {$gt: ISODate("2020-01-01")}}}]',
    '[{$group: {_id: null, total: {$sum: 1}}}]',
    '[{$sort: {testItem: -1}}, {$skip: 2}, {$limit: 5}]',
    '[{$count: "total"}]',
    '[{$unwind: "$tags"}]',
    '[{$unwind: {path: "$tags"}}]',
    '[{$unset: "tags"}]'
  ]) {
    it(`accepts ${pipeline}`, async () => {
      assert.deepEqual(await isValidAggregation(pipeline), {})
    })
  }

  const invalid: [pipeline: string, error: RegExp][] = [
    ['', /^Empty$/],
    ['{}', /^Must be an array of stages$/],
    ['[1]', /^Stage at index 0 must be an object$/],
    ['[{$match: {}, $sort: {}}]', /must have exactly one key/],
    ['[{match: {}}]', /Invalid operator "match" at index 0/],
    ['[{$bogus: 1}]', /Unknown stage operator: "\$bogus" at index 0/],
    ['[{$match: {}}, {$limit: -1}]', /Invalid value for \$limit at index 1/],
    ['[{$sort: {testItem: 2}}]', /Invalid sort value for field "testItem"/],
    ['[{$count: ""}]', /Must be a non-empty string/],
    ['[{$unwind: "tags"}]', /Must start with \$/],
    ['[{$unset: ["tags", 1]}]', /All elements must be strings/],
    ['[{$group: null}]', /cannot be null or undefined/],
    // The filter of a $match stage is held to the same rules as a plain query
    ['[{$match: {age: {$foo: 1}}}]', /Invalid \$match at index 0: Invalid operator: "\$foo" in age/],
    ['[{', /^Invalid syntax: /]
  ]

  for (const [pipeline, error] of invalid) {
    it(`rejects ${JSON.stringify(pipeline)}`, async () => {
      assert.match((await isValidAggregation(pipeline)).error!, error)
    })
  }
})
