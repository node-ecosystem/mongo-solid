import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { type Document, MinKey, ObjectId } from 'mongodb'

import { generateCollectionCsv } from '@/server/utils/generateCollectionCsv'

import { fakeCursor } from '../../helpers/fakeMongo.ts'
import { readText } from '../../helpers/readText.ts'

const toCsv = (docs: Document[]) => readText(generateCollectionCsv(fakeCursor(docs)))

describe('generateCollectionCsv', () => {
  it('flattens nested objects into dotted columns', async () => {
    assert.equal(await toCsv([{ a: { b: 2 } }]), 'a.b\n2\n')
  })

  it('builds the header from every document, leaving missing fields empty', async () => {
    assert.equal(await toCsv([{ b: 2, a: 2 }, { c: 3, a: 4 }]), 'b,a,c\n2,2,\n,4,3\n')
  })

  it('keeps arrays in a single cell', async () => {
    assert.equal(await toCsv([{ a: { b: [1, 2, 3] } }]), 'a.b\n"[1,2,3]"\n')
    assert.equal(await toCsv([{ a: { b: [{ a: 2 }, 3] } }]), 'a.b\n"[{""a"":2},3]"\n')
  })

  // Tagged values can be told apart from plain ones when the file is imported back
  it('keeps BSON types tagged as Extended JSON', async () => {
    const csv = await toCsv([{ id: new ObjectId('111111111111111111111111'), when: new Date(Date.UTC(2017, 1, 11)), key: new MinKey() }])

    assert.equal(csv, 'id,when,key\n"{""$oid"":""111111111111111111111111""}","{""$date"":""2017-02-11T00:00:00Z""}","{""$minKey"":1}"\n')
  })

  it('quotes cells containing commas, quotes or line breaks', async () => {
    assert.equal(await toCsv([{ text: 'he said "hi", ok\nbye' }]), 'text\n"he said ""hi"", ok\nbye"\n')
  })

  it('tells an empty string, a null and a missing field apart', async () => {
    assert.equal(await toCsv([{ a: '', b: 1 }, { a: null, b: 2 }, { b: 3 }]), 'a,b\n"",1\nnull,2\n,3\n')
  })
})
