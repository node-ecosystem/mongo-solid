import { Readable } from 'node:stream'
import { HTTPException } from 'hono/http-exception'
import { BSON, GridFSBucket, type GridFSFile } from 'mongodb'

import config from '@/server/config'
import { connectClient, getDb } from '@/server/db'
import { getBuckets } from '@/utils/gridfs'
import { checkDatabase } from '@/utils/validations/serverChecks'

const { EJSON } = BSON

// `contentType` of the file itself is where it was before the drivers moved it to the metadata
export type StoredFile = GridFSFile & { contentType?: string }

export async function openBucket(database: string, bucketName: string) {
  if (!config.options.gridFSEnabled) throw new HTTPException(403, { message: 'GridFS is not enabled' })

  await connectClient()
  const { error } = checkDatabase(database)
  if (error) throw new HTTPException(404, { message: error })
  if (!getBuckets(globalThis.mongo.collections[database]).includes(bucketName)) {
    throw new HTTPException(404, { message: `Bucket "${bucketName}" not found!` })
  }

  const db = getDb(database)
  return {
    bucket: new GridFSBucket(db, { bucketName }),
    files: db.collection<StoredFile>(`${bucketName}.files`)
  }
}

// The id is in Extended JSON: a file can have an `_id` of any type, not only an ObjectId
export async function findFile(files: Awaited<ReturnType<typeof openBucket>>['files'], id: string) {
  let _id
  try {
    _id = EJSON.parse(id, { relaxed: false })
  } catch {
    throw new HTTPException(400, { message: 'Invalid file id' })
  }
  // $eq: an id made of a query operator must not match another file
  const file = await files.findOne({ _id: { $eq: _id } })
  if (!file) throw new HTTPException(404, { message: 'File not found!' })
  return file
}

export async function downloadFile(database: string, bucketName: string, id: string) {
  const { bucket, files } = await openBucket(database, bucketName)
  const file = await findFile(files, id)

  // The type was given by whoever uploaded the file: only what looks like one is sent back
  const type = String(file.metadata?.contentType ?? file.contentType)
  const filename = encodeURIComponent(String(file.filename ?? ''))
    .replaceAll(/['()*]/g, (char) => `%${char.codePointAt(0)!.toString(16).toUpperCase()}`)

  // @ts-expect-error Response is typed by the DOM lib, which does not know the stream of Node.js
  return new Response(Readable.toWeb(bucket.openDownloadStream(file._id)), {
    headers: {
      // Saved, never rendered: an uploaded HTML file must not run as a page of the application
      'Content-Disposition': `attachment; filename*=UTF-8''${filename}`,
      'Content-Length': String(file.length),
      'Content-Type': /^[\w.+-]+\/[\w.+-]+$/.test(type) ? type : 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff'
    }
  })
}
