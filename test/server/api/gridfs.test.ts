import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'

import { installFakeMongo, uninstallFakeMongo, type FakeCall } from '../../helpers/fakeMongo.ts'

const { default: gridfsDelete } = await import('@/server/api/gridfsDelete')
const { default: gridfsUpload } = await import('@/server/api/gridfsUpload')
const { default: config } = await import('@/server/config')

const ID = '{"$oid":"4fb1299686a989240b000001"}'
const target = { database: 'testdb', bucket: 'fs' }

describe('GridFS API', () => {
  const defaults = { ...config.options }
  let calls: FakeCall[]

  beforeEach(() => {
    config.options.gridFSEnabled = true
    calls = installFakeMongo({ collections: ['fs.files', 'fs.chunks', 'lonely.files'], docs: [{ _id: 'stored-id' }] })
  })

  afterEach(() => {
    Object.assign(config.options, defaults)
    uninstallFakeMongo()
  })

  it('deletes the file it found, and its chunks', async () => {
    await gridfsDelete({ ...target, id: ID })

    assert.deepEqual(calls.map(({ method, collection }) => `${collection}.${method}`), ['fs.files.findOne', 'fs.files.deleteOne', 'fs.chunks.deleteMany'])
    // By the id of the stored file, not by what was sent
    assert.deepEqual(calls[1].args[0], { _id: { $eq: 'stored-id' } })
    assert.deepEqual(calls[2].args[0], { files_id: { $eq: 'stored-id' } })
  })

  it('looks an id up by value, so that a query operator matches nothing else', async () => {
    await gridfsDelete({ ...target, id: '{"$ne":null}' })

    assert.deepEqual(calls[0].args[0], { _id: { $eq: { $ne: null } } })
  })

  it('refuses an id which is not Extended JSON', async () => {
    await assert.rejects(gridfsDelete({ ...target, id: 'nope' }), { status: 400 })
    assert.deepEqual(calls, [])
  })

  it('knows a bucket by its two collections', async () => {
    await assert.rejects(gridfsDelete({ ...target, bucket: 'lonely', id: ID }), { status: 404 })
    await assert.rejects(gridfsUpload({ ...target, bucket: 'other', file: new File(['a'], 'a.txt') }), { status: 404 })
    assert.deepEqual(calls, [])
  })

  it('refuses everything while GridFS is not enabled', async () => {
    config.options.gridFSEnabled = false

    await assert.rejects(gridfsDelete({ ...target, id: ID }), { status: 403 })
    await assert.rejects(gridfsUpload({ ...target, file: new File(['a'], 'a.txt') }), { status: 403 })
    assert.deepEqual(calls, [])
  })

  it('refuses to change files in read-only mode', async () => {
    config.options.readOnly = true

    await assert.rejects(gridfsDelete({ ...target, id: ID }), { status: 403 })
    await assert.rejects(gridfsUpload({ ...target, file: new File(['a'], 'a.txt') }), { status: 403 })
    assert.deepEqual(calls, [])
  })

  it('refuses to delete, but not to upload, in no-delete mode', async () => {
    config.options.noDelete = true

    await assert.rejects(gridfsDelete({ ...target, id: ID }), { status: 403 })
    await assert.rejects(gridfsUpload({ ...target, file: 'not a file' as unknown as File }), { status: 400 })
    assert.deepEqual(calls, [])
  })
})
