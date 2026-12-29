import { HTTPException } from 'hono/http-exception'

import { connectClient, getDb } from '@/server/db'
import { checkDatabaseCollection, checkOptions } from '@/utils/validations/serverChecks'

export default async function collectionCompact({ database, collection }: {
  database: string
  collection: string
}) {
  type ResultCompact = {
    session: {
      success: boolean
    }
  }
  const { error: optionError } = checkOptions({ readOnly: false })
  if (optionError) throw new HTTPException(403, { message: optionError })
  await connectClient()
  const { error } = checkDatabaseCollection(database, collection)
  if (error) throw new HTTPException(404, { message: error })

  const { session: { success } } = await getDb(database).command({ compact: collection }) as ResultCompact
  if (!success) throw new HTTPException(500, { message: `Failed to compact collection "${collection}"` })

  return {}
}
