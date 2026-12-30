import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import mongoSolid from '../../lib/middleware.mjs'

describe('mongoSolid', () => {
  // The base URL ends up in the markup of every page: it is refused before the server is even imported
  it('refuses a base URL that is not a plain path', async () => {
    for (const baseUrl of ['/a b', '/a/../b', '/a?b', 'https://host/a', '/a"b']) {
      await assert.rejects(mongoSolid({ site: { baseUrl } }), { code: 'ERR_MONGO_SOLID_CONFIG' }, baseUrl)
    }
  })
})
