import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import isValidDatabaseName from '@/utils/validations/isValidDatabaseName'

describe('isValidDatabaseName', () => {
  for (const name of ['somedb_123123', 'somedb-123123', 'SOME_DB-1231', 'SOMEDB&1231', 'x'.repeat(63)]) {
    it(`accepts ${JSON.stringify(name)}`, () => {
      assert.deepEqual(isValidDatabaseName(name), {})
    })
  }

  for (const name of ['somedb 123123', 'SOME$DB1231', 'SOMEDB<1231', 'SOMEDB>1231', 'SOMEDB"123', 'some.db', 'some/db']) {
    it(`rejects ${JSON.stringify(name)}`, () => {
      assert.match(isValidDatabaseName(name).error!, /must not contain/)
    })
  }

  it('rejects names of 64 characters or more', () => {
    assert.equal(isValidDatabaseName('x'.repeat(64)).error, 'Database name must have fewer than 64 characters')
  })

  it('reports both problems for a long name with forbidden characters', () => {
    const { error } = isValidDatabaseName('$'.repeat(64))

    assert.match(error!, /fewer than 64 characters/)
    assert.match(error!, /must not contain/)
  })
})
