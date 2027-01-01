import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import api from '@/server/api'
import config from '@/server/config'

import { type FakeCall, installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'

const DOCUMENT_ID = '4fb1299686a989240b000001'
const target = { database: 'testdb', collection: 'test/items' }

// An export runs its pipeline as written, so a stage of it can write
const exportPipeline = (query: string) => api.collectionExport({ ...target, query: { aggregate: 'true', query } })

type Handler = [name: string, operation: string, call: () => Promise<unknown>]

// Each handler of the API that changes data, with the driver operation it ends in
const deletes: Handler[] = [
  ['collectionExport with $out', 'aggregate', () => exportPipeline('[{$out: "copy"}]')],
  // A Map has no keys of its own, but reaches the server as the stage it holds
  ['collectionExport with $out in a Map', 'aggregate', () => exportPipeline('[new Map([["$out", "copy"]])]')],
  ['documentDelete', 'deleteOne', () => api.documentDelete({ ...target, _id: DOCUMENT_ID, sub_type: undefined })],
  ['collectionDelete', 'drop', () => api.collectionDelete(target)],
  ['collectionDeleteIndex', 'dropIndex', () => api.collectionDeleteIndex({ ...target, indexName: 'testItem_1' })],
  ['databaseDelete', 'dropDatabase', () => api.databaseDelete({ database: target.database })]
]

const writes: Handler[] = [
  ['collectionExport with $merge', 'aggregate', () => exportPipeline('[{$merge: "copy"}]')],
  ['documentCreate', 'insertOne', () => api.documentCreate({ ...target, doc: '{added: true}' })],
  ['documentUpdate', 'replaceOne', () => api.documentUpdate({ ...target, _id: DOCUMENT_ID, sub_type: undefined, doc: '{updated: true}' })],
  ['collectionImport', 'insertMany', () => api.collectionImport({ ...target, file: new File(['[{"imported":true}]'], 'items.json', { type: 'application/json' }) })],
  ['collectionCreate', 'createCollection', () => api.collectionCreate({ database: target.database, collection: 'created' })],
  ['collectionRename', 'rename', () => api.collectionRename({ ...target, newCollection: 'renamed' })],
  ['collectionCreateIndex', 'createIndex', () => api.collectionCreateIndex({ ...target, doc: '{testItem: 1}' })],
  ['collectionCompact', 'command', () => api.collectionCompact(target)],
  ['databaseCreate', 'createCollection', () => api.databaseCreate({ database: 'created' })]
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

  const itIsRefused = ([name, , call]: Handler) => {
    it(`${name} is refused and changes nothing`, async () => {
      await assert.rejects(call, { status: 403 })

      assert.deepEqual(calls, [])
    })
  }

  const itIsAllowed = ([name, operation, call]: Handler) => {
    it(`${name} is allowed`, async () => {
      await call()

      assert.equal(calls.at(-1)!.method, operation)
    })
  }

  describe('with no restrictions', () => {
    for (const handler of [...deletes, ...writes]) itIsAllowed(handler)
  })

  describe('readOnly', () => {
    beforeEach(() => {
      config.options.readOnly = true
    })

    for (const handler of [...deletes, ...writes]) itIsRefused(handler)
  })

  describe('noDelete', () => {
    beforeEach(() => {
      config.options.noDelete = true
    })

    for (const handler of deletes) itIsRefused(handler)
    for (const handler of writes) itIsAllowed(handler)
  })
})
