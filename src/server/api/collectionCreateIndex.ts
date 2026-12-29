import { HTTPException } from 'hono/http-exception'

import { connectClient, getDb } from '@/server/db'
import toBSON from '@/utils/toBSON'
import { checkDatabaseCollection, checkOptions } from '@/utils/validations/serverChecks'

export default async function collectionCreateIndex({ database, collection, doc }: {
  database: string
  collection: string
  doc: string
}) {
  const { error: optionError } = checkOptions({ readOnly: false })
  if (optionError) throw new HTTPException(403, { message: optionError })
  await connectClient()
  const { error } = checkDatabaseCollection(database, collection)
  if (error) throw new HTTPException(404, { message: error })

  let _doc
  try {
    _doc = await toBSON(doc)
  } catch (error) {
    throw new HTTPException(400, { message: `Failed to parse document: ${(error as Error).message}` })
  }

  const indexName = await getDb(database).collection(collection).createIndex(_doc)
  return { indexName }
}
