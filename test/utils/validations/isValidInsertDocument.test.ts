import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import isValidInsertDocument, { isValidInsertDocumentEntry } from '@/utils/validations/isValidInsertDocument'

describe('isValidInsertDocument', () => {
  for (const doc of [
    '{}',
    '{ "name": "Alice", "age": 30 }',
    '{ tags: ["a", "b"], meta: { views: 0 } }',
    '{ _id: ObjectId(), testValue: "x" }',
    '{ _id: UUID(), testValue: 1 }'
  ]) {
    it(`accepts ${doc}`, async () => {
      assert.deepEqual(await isValidInsertDocument(doc), {})
    })
  }

  const invalid: [doc: string, error: RegExp][] = [
    ['', /cannot be empty/],
    ['[]', /^Must be a valid object$/],
    ['"just a string"', /^Must be a valid object$/],
    ['{ name:', /^Invalid syntax: /],
    ['{ "   ": "value" }', /Empty or whitespace-only field name at 'root'/],
    ['{ "$set": { "name": "X" } }', /Top-level field cannot start with '\$' \(found '\$set'\)/],
    ['{ meta: { $set: 1 } }', /Update operator '\$set' is not allowed in insert document at 'meta\.\$set'/],
    ['{ list: [{ $inc: 1 }] }', /Update operator '\$inc' is not allowed in insert document at 'list\[0\]\.\$inc'/]
  ]

  for (const [doc, error] of invalid) {
    it(`rejects ${JSON.stringify(doc)}`, async () => {
      assert.match((await isValidInsertDocument(doc)).error!, error)
    })
  }
})

describe('isValidInsertDocumentEntry', () => {
  it('validates a single property, with or without its trailing comma', async () => {
    assert.deepEqual(await isValidInsertDocumentEntry('  name: "Alice",'), {})
    assert.deepEqual(await isValidInsertDocumentEntry('meta: {\n  views: 0\n}'), {})
  })

  it('applies the rules of a whole document to the property', async () => {
    assert.match((await isValidInsertDocumentEntry('"$set": 1')).error!, /Top-level field cannot start with '\$'/)
    assert.match((await isValidInsertDocumentEntry('broken: {')).error!, /^Invalid syntax: /)
  })
})
