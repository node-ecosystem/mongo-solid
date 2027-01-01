import { BSON } from 'mongodb'
import type { PageContextServer } from 'vike-lite'
import { render } from 'vike-lite/server/abort'

import config from '@/server/config'
import { getDb } from '@/server/db'
import type { StoredFile } from '@/server/utils/gridfs'
import { getBuckets } from '@/utils/gridfs'
import { bytesToSize, docToString } from '@/utils/mappers/mapUtils'
import { checkDatabase } from '@/utils/validations/serverChecks'

const { EJSON } = BSON

const toBucketFile = (file: StoredFile): BucketFile => {
  const { contentType = file.contentType, ...metadata } = file.metadata ?? {}
  return {
    id: EJSON.stringify(file._id, { relaxed: false }),
    filename: String(file.filename ?? ''),
    size: bytesToSize(file.length),
    uploadDate: String(docToString(file.uploadDate) ?? ''),
    contentType: contentType && String(contentType),
    metadata: Object.keys(metadata).length > 0 ? docToString(metadata as any) as object : undefined
  }
}

export const data = async (pageContext: PageContextServer<DataBucket>) => {
  const _data = {} as DataBucket
  if (pageContext.data.isAuthorized) {
    const { dbName, bucketName } = pageContext.routeParams
    const { mongo } = globalThis
    if (!config.options.gridFSEnabled || checkDatabase(dbName).error || !getBuckets(mongo.collections[dbName]).includes(bucketName)) {
      throw render(404, `Bucket "${bucketName}" not found!`)
    }

    const files = getDb(dbName).collection<StoredFile>(`${bucketName}.files`)
    const { documentsPerPage } = config.options
    const count = await files.countDocuments()
    const pages = Math.ceil(count / documentsPerPage) || 1
    const requested = Math.trunc(Number(new URL(pageContext.urlOriginal).searchParams.get('page'))) || 1
    // The last page goes away with its last file
    const page = Math.min(Math.max(requested, 1), pages)
    // The order of the index the drivers create
    const docs = await files.find()
      .sort({ filename: 1, uploadDate: 1 })
      .skip((page - 1) * documentsPerPage)
      .limit(documentsPerPage)
      .toArray()

    _data.title = `GridFS: ${bucketName} - Mongo Solid`
    _data.selectedDatabase = dbName
    _data.collections = mongo.collections[dbName]
    _data.bucketName = bucketName
    _data.files = docs.map((doc) => toBucketFile(doc))
    _data.count = count
    _data.page = page
    _data.pages = pages
  }
  return _data
}
