import { BSON, type AbstractCursor, type Document } from 'mongodb'

const { EJSON } = BSON

const encoder = new TextEncoder()

/**
Streams a cursor as newline-delimited JSON: one Extended JSON document per line, which is
what mongoexport writes and mongoimport reads by default.
*/
export async function* generateCollectionNdjson(cursor: AbstractCursor<Document>): AsyncGenerator<Uint8Array> {
  try {
    for await (const doc of cursor) {
      yield encoder.encode(`${EJSON.stringify(doc)}\n`)
    }
  } finally {
    await cursor.close()
  }
}
