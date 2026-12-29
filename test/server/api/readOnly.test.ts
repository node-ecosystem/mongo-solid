import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import type { HTTPException } from 'hono/http-exception'

import api from '@/server/api'
import config from '@/server/config'

import { type FakeCall, installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'

const DOCUMENT_ID = '4fb1299686a989240b000001'
const target = { database: 'testdb', collection: 'test/items' }

// Each delete of the API, with the driver operation it ends in
const deletes: [name: string, operation: string, call: () => Promise<unknown>][] = [
  ['documentDelete', 'deleteOne', () => api.documentDelete({ ...target, _id: DOCUMENT_ID, sub_type: undefined })],
  ['collectionDelete', 'drop', () => api.collectionDelete(target)],
  ['collectionDeleteIndex', 'dropIndex', () => api.collectionDeleteIndex({ ...target, indexName: 'testItem_1' })],
  ['databaseDelete', 'dropDatabase', () => api.databaseDelete({ database: target.database })]
]

const writes: [name: string, call: () => Promise<unknown>][] = [
  ['documentCreate', () => api.documentCreate({ ...target, doc: '{added: true}' })],
  ['documentUpdate', () => api.documentUpdate({ ...target, _id: DOCUMENT_ID, sub_type: undefined, doc: '{updated: true}' })],
  ['collectionImport', () => api.collectionImport({ ...target, file: new File(['[{"imported":true}]'], 'items.json', { type: 'application/json' }) })],
  ['collectionCreate', () => api.collectionCreate({ database: target.database, collection: 'created' })],
  ['collectionRename', () => api.collectionRename({ ...target, newCollection: 'renamed' })],
  ['collectionCreateIndex', () => api.collectionCreateIndex({ ...target, doc: '{testItem: 1}' })],
  ['databaseCreate', () => api.databaseCreate({ database: 'created' })]
]

// readOnly and noDelete make an instance safe to expose. Hiding the buttons is not enough:
// the API is reachable with a plain HTTP request, so the handlers have to refuse as well.
describe('readOnly and noDelete', () => {
  let calls: FakeCall[]

  beforeEach(() => {
    calls = installFakeMongo({ docs: [{ _id: DOCUMENT_ID }] })
  })

  afterEach(() => {
    config.options.readOnly = false
    config.options.noDelete = false
    uninstallFakeMongo()
  })

  describe('with no restrictions', () => {
    for (const [name, operation, call] of deletes) {
      it(`${name} deletes`, async () => {
        await call()

        assert.deepEqual(calls.map(({ method }) => method), [operation])
      })
    }
  })

  for (const option of ['readOnly', 'noDelete'] as const) {
    describe(option, () => {
      beforeEach(() => {
        config.options[option] = true
      })

      for (const [name, , call] of deletes) {
        it(`${name} is refused and deletes nothing`, async () => {
          await assert.rejects(call, { status: 403 })

          assert.deepEqual(calls, [])
        })
      }
    })
  }

  it('noDelete still allows adding a document', async () => {
    config.options.noDelete = true

    await api.documentCreate({ ...target, doc: '{added: true}' })

    assert.deepEqual(calls.map(({ method }) => method), ['insertOne'])
  })

  it('readOnly refuses every write', { todo: 'only the delete handlers check readOnly: these still write when it is on' }, async () => {
    config.options.readOnly = true
    const allowed: string[] = []

    for (const [name, call] of writes) {
      try {
        await call()
        allowed.push(name)
      } catch (error) {
        if ((error as HTTPException).status !== 403) throw error
      }
    }

    assert.deepEqual(allowed, [])
  })
})
