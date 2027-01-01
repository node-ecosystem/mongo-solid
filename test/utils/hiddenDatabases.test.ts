import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { reachesHiddenDatabase } from '@/utils/hiddenDatabases'

const lists = { blacklist: ['secret'] }
const target = { db: 'secret', coll: 'items' }

describe('reachesHiddenDatabase', () => {
  const reaching = {
    $out: [{ $out: target }],
    $merge: [{ $merge: { into: target } }],
    $lookup: [{ $lookup: { from: target, as: 'found' } }],
    'a nested pipeline': [{ $facet: { all: [{ $unionWith: target }] } }]
  }

  for (const [name, pipeline] of Object.entries(reaching)) {
    it(`finds a hidden database in ${name}`, () => {
      assert.equal(reachesHiddenDatabase(pipeline, lists), true)
    })
  }

  it('lets through visible databases, and fields which are only named db', () => {
    const pipeline = [{ $match: { db: 'secret' } }, { $merge: 'secret' }, { $out: { db: 'shop', coll: 'items' } }]

    assert.equal(reachesHiddenDatabase(pipeline, lists), false)
  })
})
