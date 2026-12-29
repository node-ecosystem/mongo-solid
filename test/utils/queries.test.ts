import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { type Collection, type Document, ObjectId, UUID } from 'mongodb'

import config from '@/server/config'
import { getAggregatePipeline, getItemsAndCount, getQuery, getQueryOptions } from '@/utils/queries'

import { canonical } from '../helpers/bson.ts'

const OBJECT_ID = '4fb1299686a989240b000001'
const UUID_STRING = '0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b'

describe('getQuery', () => {
  it('matches everything when no search is given', async () => {
    assert.deepEqual(await getQuery({}), {})
  })

  describe('simple search', () => {
    const cases: [type: TypeMapKeys, value: string, expected: unknown][] = [
      ['S', 'x', 'x'],
      ['N', '12', 12],
      ['B', 'true', true],
      ['J', '{"b":1}', { b: 1 }],
      ['R', 'ab+', /ab+/i],
      ['O', OBJECT_ID, new ObjectId(OBJECT_ID)],
      ['O', `ObjectId("${OBJECT_ID}")`, new ObjectId(OBJECT_ID)],
      ['U', UUID_STRING, new UUID(UUID_STRING)]
    ]

    for (const [type, value, expected] of cases) {
      it(`converts ${value} with type ${type}`, async () => {
        assert.deepEqual(canonical(await getQuery({ key: 'field', value, type })), canonical({ field: expected }))
      })
    }

    it('converts false with type B', { todo: 'the B converter is Boolean(), and Boolean("false") is true' }, async () => {
      assert.deepEqual(await getQuery({ key: 'field', value: 'false', type: 'B' }), { field: false })
    })

    it('rejects an unknown type', async () => {
      await assert.rejects(() => getQuery({ key: 'field', value: 'x', type: 'Z' as TypeMapKeys }), /Invalid query type: Z/)
    })
  })

  describe('advanced search', () => {
    it('parses a filter', async () => {
      assert.deepEqual(await getQuery({ query: '{testItem:1}' }), { testItem: 1 })
    })

    it('parses an aggregation pipeline', async () => {
      assert.deepEqual(await getQuery({ query: '[{$match:{testItem:1}}]' }), [{ $match: { testItem: 1 } }])
      assert.deepEqual(await getQuery({ query: '[]' }), [])
    })

    it('rejects a query that cannot be parsed', async () => {
      await assert.rejects(() => getQuery({ query: '{testItem:' }), /Query entered is not valid/)
    })
  })
})

describe('getQueryOptions', () => {
  const limit = config.options.documentsPerPage

  it('limits results to one page', async () => {
    assert.deepEqual(await getQueryOptions({}), { limit })
  })

  it('sorts ascending by default and descending with a leading dash', async () => {
    assert.deepEqual((await getQueryOptions({ sort: 'name,-age' })).sort, { name: 1, age: -1 })
  })

  it('skips the previous pages', async () => {
    assert.equal((await getQueryOptions({ page: '1' })).skip, 0)
    assert.equal((await getQueryOptions({ page: '3' })).skip, 2 * limit)
  })

  it('parses the projection, ignoring one that is not valid', async () => {
    assert.deepEqual((await getQueryOptions({ projection: '{name:1}' })).projection, { name: 1 })
    assert.equal((await getQueryOptions({ projection: '{name:' })).projection, undefined)
  })
})

describe('getAggregatePipeline', () => {
  const stages = [{ $match: { testItem: 1 } }]

  it('appends sorting, paging and counting to the stages', () => {
    const pipeline = getAggregatePipeline(stages, { limit: 10, sort: { testItem: -1 }, projection: { testItem: 1 } })

    assert.deepEqual(pipeline, [
      { $match: { testItem: 1 } },
      { $sort: { testItem: -1 } },
      {
        $facet: {
          count: [{ $count: 'count' }],
          items: [{ $skip: 0 }, { $limit: 10 }, { $project: { testItem: 1 } }]
        }
      }
    ])
    assert.equal(stages.length, 1, 'the stages given by the caller must not be modified')
  })

  it('returns one page of items on later pages', { todo: '$limit runs after $skip but is still limit + skip, so page 3 returns 30 items' }, () => {
    const [, facet] = getAggregatePipeline(stages, { limit: 10, skip: 20 }) as [unknown, { $facet: { items: unknown[] } }]

    assert.deepEqual(facet.$facet.items, [{ $skip: 20 }, { $limit: 10 }])
  })
})

describe('getItemsAndCount', () => {
  const fakeCollection = (aggregateResult: Document[] = []) => {
    const calls: { method: string, args: unknown[] }[] = []
    const collection = {
      find: (...args: unknown[]) => {
        calls.push({ method: 'find', args })
        return { toArray: async () => [{ testItem: 1 }] }
      },
      count: async () => 4,
      aggregate: (...args: unknown[]) => {
        calls.push({ method: 'aggregate', args })
        return { toArray: async () => aggregateResult }
      }
    }
    return { calls, collection: collection as unknown as Collection<Document> }
  }

  it('finds and counts the documents matching the query', async () => {
    const { calls, collection } = fakeCollection()

    const result = await getItemsAndCount({ query: '{testItem:1}' }, { limit: 10 }, collection, config)

    assert.deepEqual(result, { items: [{ testItem: 1 }], count: 4 })
    assert.deepEqual(calls.map(({ method }) => method), ['find'])
    assert.deepEqual(calls[0].args[0], { testItem: 1 })
  })

  it('runs the pipeline when aggregate is on', async () => {
    const { calls, collection } = fakeCollection([{ items: [{ testItem: 1 }], count: [{ count: 1 }] }])

    const result = await getItemsAndCount({ aggregate: 'true', query: '[{$match:{testItem:1}}]' }, { limit: 10 }, collection, config)

    assert.deepEqual(result, { items: [{ testItem: 1 }], count: 1 })
    assert.deepEqual(calls.map(({ method }) => method), ['aggregate'])
  })

  it('returns everything for an empty pipeline', async () => {
    const { calls, collection } = fakeCollection()

    const result = await getItemsAndCount({ aggregate: 'true', query: '[]' }, { limit: 10 }, collection, config)

    assert.equal(result.count, 4)
    assert.deepEqual(calls[0], { method: 'find', args: [{}, { limit: 10 }] })
  })

  it('returns no items when the pipeline matches nothing', { todo: '$count emits no document for an empty input, so count[0] is undefined and this throws' }, async () => {
    const { collection } = fakeCollection([{ items: [], count: [] }])

    const result = await getItemsAndCount({ aggregate: 'true', query: '[{$match:{testItem:99}}]' }, { limit: 10 }, collection, config)

    assert.deepEqual(result, { items: [], count: 0 })
  })
})
