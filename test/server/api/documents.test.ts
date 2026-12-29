import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'node:test'

import { Binary, ObjectId, UUID } from 'mongodb'

import api from '@/server/api'

import { canonical } from '../../helpers/bson.ts'
import { installFakeMongo, uninstallFakeMongo } from '../../helpers/fakeMongo.ts'

const DOCUMENT_ID = '4fb1299686a989240b000001'
const UUID_STRING = '0e1f2a3b-4c5d-4e6f-8a9b-0c1d2e3f4a5b'
const target = { database: 'testdb', collection: 'test/items' }

afterEach(uninstallFakeMongo)

describe('documentCreate', () => {
  it('inserts the document with the BSON types written in it', async () => {
    const calls = installFakeMongo()

    const { insertedId } = await api.documentCreate({
      ...target,
      doc: `{_id: ObjectId("${DOCUMENT_ID}"), uuid: UUID("${UUID_STRING}"), count: 1, name: "x"}`
    })

    assert.equal(String(insertedId), DOCUMENT_ID)
    assert.deepEqual(calls.map(({ method }) => method), ['insertOne'])
    assert.deepEqual(
      canonical(calls[0].args[0]),
      canonical({ _id: new ObjectId(DOCUMENT_ID), uuid: new UUID(UUID_STRING), count: 1, name: 'x' })
    )
  })

  it('answers 400 for a document that cannot be parsed and inserts nothing', async () => {
    const calls = installFakeMongo()

    await assert.rejects(() => api.documentCreate({ ...target, doc: '{_id:' }), { status: 400 })

    assert.deepEqual(calls, [])
  })

  it('answers 404 for an unknown database or collection', async () => {
    installFakeMongo()

    await assert.rejects(() => api.documentCreate({ ...target, database: 'nope', doc: '{}' }), { status: 404, message: 'Database "nope" not found!' })
    await assert.rejects(() => api.documentCreate({ ...target, collection: 'nope', doc: '{}' }), { status: 404, message: 'Collection "nope" not found!' })
  })
})

describe('documentUpdate', () => {
  const update = (doc: string) => api.documentUpdate({ ...target, _id: DOCUMENT_ID, sub_type: undefined, doc })

  it('replaces the document, keeping its id whatever the new text says', async () => {
    const calls = installFakeMongo({ docs: [{ _id: new ObjectId(DOCUMENT_ID), testValue: 'before' }] })

    await update('{_id: ObjectId("ffffffffffffffffffffffff"), testValue: "after"}')

    const [filter, replacement] = calls.find(({ method }) => method === 'replaceOne')!.args
    assert.deepEqual(canonical(filter), canonical({ _id: new ObjectId(DOCUMENT_ID) }))
    assert.deepEqual(canonical(replacement), canonical({ _id: new ObjectId(DOCUMENT_ID), testValue: 'after' }))
  })

  it('answers 400 for a document that cannot be parsed and replaces nothing', async () => {
    const calls = installFakeMongo({ docs: [{ _id: new ObjectId(DOCUMENT_ID) }] })

    await assert.rejects(() => update('{testValue:'), { status: 400 })

    assert.deepEqual(calls.map(({ method }) => method), ['findOne'])
  })

  it('answers 404 when the document does not exist', async () => {
    installFakeMongo({ docs: [] })

    await assert.rejects(() => update('{testValue: "after"}'), { status: 404 })
  })
})

describe('documentDelete', () => {
  it('deletes a document whose id is a UUID', async () => {
    const calls = installFakeMongo()

    await api.documentDelete({ ...target, _id: UUID_STRING, sub_type: Binary.SUBTYPE_UUID })

    assert.deepEqual(calls.map(({ method }) => method), ['deleteOne'])
    assert.deepEqual(canonical(calls[0].args[0]), canonical({ _id: new UUID(UUID_STRING) }))
  })
})
