import { HTTPException } from 'hono/http-exception'

import { connectClient, getDb } from '@/server/db'
import { checkOptions } from '@/utils/validations/serverChecks'

export default async function collectionCreate({ database, collection }: {
  database: string
  collection: string
}) {
  const { error: optionError } = checkOptions({ readOnly: false })
  if (optionError) throw new HTTPException(403, { message: optionError })
  await connectClient()
  await getDb(database).createCollection(collection)
  return {}
}
