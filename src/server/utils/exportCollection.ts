import { ReadableStream } from 'node:stream/web'
import { HTTPException } from 'hono/http-exception'
import type { AbstractCursor, Document } from 'mongodb'

import { connectClient, getDb } from '@/server/db'
import { getExportCursor } from '@/utils/queries'
import { checkDatabaseCollection } from '@/utils/validations/serverChecks'

export type ExportParameters = {
  database: string
  collection: string
  query: QueryParameter
}

type ExportFormat = {
  generate: (cursor: AbstractCursor<Document>) => AsyncGenerator<Uint8Array>
  contentType: string
  // The import recognises a file by its extension when the browser gives it no type
  extension: string
}

// Streams the documents of a search as a download in the given format
export default async function exportCollection({ database, collection, query }: ExportParameters, { generate, contentType, extension }: ExportFormat) {
  await connectClient()
  const { error } = checkDatabaseCollection(database, collection)
  if (error) throw new HTTPException(404, { message: error })

  const lists = globalThis.mongo.connections[database].info.info
  const cursor = await getExportCursor(query, getDb(database).collection(collection), lists)
  const webStream = ReadableStream.from(generate(cursor))
  const filename = `${encodeURI(collection)}.${extension}`
  // @ts-expect-error Response should be from Node.js, not from the DOM lib
  // tsconfig.json lib imports Client (DOM and DOM.Iterable) and Server (@types/node)
  // Both includes Response but TypeScript resolves Response as Client
  return new Response(webStream, {
    status: 200,
    headers: {
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Type': `${contentType}; charset=utf-8`,
      Filename: filename
    }
  })
}
