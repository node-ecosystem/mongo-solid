import { HTTPException } from 'hono/http-exception'

import { connectClient, getDb } from '@/server/db'
import { checkDatabaseCollection, checkOptions } from '@/utils/validations/serverChecks'

export default async function collectionRename({ database, collection, newCollection }: {
  database: string
  collection: string
  newCollection: string
}) {
  const { error: optionError } = checkOptions({ readOnly: false })
  if (optionError) throw new HTTPException(403, { message: optionError })
  await connectClient()
  const { error } = checkDatabaseCollection(database, collection)
  if (error) throw new HTTPException(404, { message: error })

  try {
    await getDb(database).collection(collection).rename(newCollection)
  } catch (error) {
    console.debug(error)
    throw new HTTPException(500, { message: `Error to rename collection "${collection}" in "${newCollection}". ${(error as Error).message}` })
  }
  return {}
}
