import { HTTPException } from 'hono/http-exception'

import { findFile, openBucket } from '@/server/utils/gridfs'
import { checkOptions } from '@/utils/validations/serverChecks'

export default async function gridfsDelete({ database, bucket, id }: {
  database: string
  bucket: string
  id: string
}) {
  const { error: optionError } = checkOptions({ readOnly: false, noDelete: false })
  if (optionError) throw new HTTPException(403, { message: optionError })

  const { bucket: gridFS, files } = await openBucket(database, bucket)
  const { _id } = await findFile(files, id)
  await gridFS.delete(_id)
  return {}
}
