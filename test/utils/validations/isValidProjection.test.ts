import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import isValidProjection from '@/utils/validations/isValidProjection'

describe('isValidProjection', () => {
  for (const projection of [
    '{}',
    '{name: 1}',
    '{name: 0}',
    '{name: true, age: true}',
    // Excluding _id is the one exclusion allowed next to inclusions
    '{name: 1, _id: 0}',
    '{tags: {$slice: 5}}',
    '{tags: {$slice: [1, 2]}}',
    '{tags: {$elemMatch: {name: "x"}}}',
    '{score: {$meta: "textScore"}}'
  ]) {
    it(`accepts ${projection}`, async () => {
      assert.deepEqual(await isValidProjection(projection), {})
    })
  }

  const invalid: [projection: string, error: RegExp][] = [
    ['', /^Empty$/],
    ['[]', /must be a non-null object/],
    ['{name:', /invalid syntax/],
    ['{name: 1, age: 0}', /Cannot mix inclusion and exclusion/],
    ['{name: true, age: false}', /Cannot mix inclusion and exclusion/],
    ['{name: 2}', /must be 0 or 1/],
    ['{name: "x"}', /Invalid projection value type for "name"/],
    ['{" ": 1}', /empty or whitespace key/],
    ['{tags: {$bogus: 1}}', /Invalid projection operator: \$bogus/],
    ['{tags: {$slice: "x"}}', /\$slice value must be/],
    ['{tags: {$elemMatch: 1}}', /\$elemMatch value must be an object/],
    ['{score: {$meta: 1}}', /\$meta value must be a string/]
  ]

  for (const [projection, error] of invalid) {
    it(`rejects ${JSON.stringify(projection)}`, async () => {
      assert.match((await isValidProjection(projection)).error!, error)
    })
  }
})
