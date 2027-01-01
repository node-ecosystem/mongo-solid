import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { HTTPException } from 'hono/http-exception'

import { openBucket } from '@/server/utils/gridfs'
import { checkOptions } from '@/utils/validations/serverChecks'

export default async function gridfsUpload({ file, database, bucket }: {
  file: File
  database: string
  bucket: string
}) {
  const { error: optionError } = checkOptions({ readOnly: false })
  if (optionError) throw new HTTPException(403, { message: optionError })
  if (!(file instanceof File)) throw new HTTPException(400, { message: 'No file' })

  const gridFS = (await openBucket(database, bucket)).bucket
  const upload = gridFS.openUploadStream(file.name, file.type ? { metadata: { contentType: file.type } } : undefined)
  try {
    await pipeline(Readable.fromWeb(file.stream() as Parameters<typeof Readable.fromWeb>[0]), upload)
  } catch (error) {
    try {
      // Removes the chunks already written
      await upload.abort()
    } catch {
      // The upload is already closed: the first error is the one to report
    }
    throw error
  }
  return { filename: file.name }
}
