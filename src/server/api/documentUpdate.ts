import { HTTPException } from 'hono/http-exception'

import { connectClient, getDb } from '@/server/db'
import { checkDatabaseCollection, checkOptions } from '@/utils/validations/serverChecks'
import buildId from '@/utils/mappers/buildId'
import toBSON from '@/utils/toBSON'

export default async function documentUpdate({ database, collection, _id, sub_type, doc }: {
  database: string
  collection: string
  _id: string | number
  sub_type: number | undefined
  doc: string
}) {
  const { error: optionError } = checkOptions({ readOnly: false })
  if (optionError) throw new HTTPException(403, { message: optionError })
  await connectClient()
  const { error } = checkDatabaseCollection(database, collection)
  if (error) throw new HTTPException(404, { message: error })

  const filter = { _id: buildId(_id, sub_type) }
  const _collection = getDb(database).collection<typeof filter>(collection)
  const _doc = await _collection.findOne(filter)
  if (!_doc) throw new HTTPException(404, { message: `Document "${_id}" not found!` })

  let docBSON
  try {
    docBSON = await toBSON(doc)
  } catch (error) {
    throw new HTTPException(400, { message: `Failed to parse document: ${(error as Error).message}` })
  }
  docBSON._id = _doc._id
  await _collection.replaceOne(filter, docBSON)
  return {}
}
