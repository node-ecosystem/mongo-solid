import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { getBuckets } from '@/utils/gridfs'

describe('getBuckets', () => {
  it('lists the names which have both their files and their chunks', () => {
    const collections = ['fs.chunks', 'fs.files', 'items', 'no.chunks.files', 'only.chunks', 'photos.v2.chunks', 'photos.v2.files']

    assert.deepEqual(getBuckets(collections), ['fs', 'photos.v2'])
  })
})
