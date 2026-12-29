import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { getInitialColumnsHeader, getNextSort, removeColumnFromSortQp } from '@/components/Collection/functions/functionsSort'

describe('getInitialColumnsHeader', () => {
  it('marks the sorted columns with their direction and the others as unsorted', () => {
    const header = getInitialColumnsHeader(['_id', 'name', 'age'], { sort: 'name,-age' })

    assert.deepEqual(header, { _id: null, name: true, age: false })
  })

  it('leaves every column unsorted without a sort parameter', () => {
    assert.deepEqual(getInitialColumnsHeader(['_id', 'name'], {}), { _id: null, name: null })
  })
})

describe('getNextSort', () => {
  it('cycles unsorted > ascending > descending > unsorted', () => {
    assert.equal(getNextSort(null), true)
    assert.equal(getNextSort(true), false)
    assert.equal(getNextSort(false), null)
  })
})

describe('removeColumnFromSortQp', () => {
  it('removes the column whatever its direction', () => {
    assert.equal(removeColumnFromSortQp('name,-age', 'age'), 'name')
    assert.equal(removeColumnFromSortQp('name,-age', 'name'), '-age')
  })

  it('leaves the other columns alone', () => {
    assert.equal(removeColumnFromSortQp('name,-age', 'city'), 'name,-age')
  })
})
