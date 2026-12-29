import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import isValidCollectionName from '@/utils/validations/isValidCollectionName'

describe('isValidCollectionName', () => {
  for (const name of ['items', 'test/items', '_items', '-items', '/items', 'items.archive', 'items2']) {
    it(`accepts ${JSON.stringify(name)}`, () => {
      assert.deepEqual(isValidCollectionName(name, []), {})
    })
  }

  for (const name of ['', '1items', 'test items', 'test$items']) {
    it(`rejects ${JSON.stringify(name)}`, () => {
      assert.match(isValidCollectionName(name, []).error!, /Collection names must begin with/)
    })
  }

  it('rejects the name of an existing collection', () => {
    assert.equal(isValidCollectionName('items', ['items']).error, 'Collection "items" already exists!')
  })
})
