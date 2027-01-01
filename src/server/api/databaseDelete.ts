import { HTTPException } from 'hono/http-exception'

import { connectClient, getDb } from '@/server/db'
import { checkOptions } from '@/utils/validations/serverChecks'

export default async function databaseDelete({ database }: { database: string }) {
  await connectClient()
  const { error: optionError } = checkOptions({ readOnly: false, noDelete: false })
  if (optionError) throw new HTTPException(403, { message: optionError })

  // Out of the try: its refusal of a hidden database keeps its status
  const db = getDb(database)
  try {
    await db.dropDatabase()
  } catch (error) {
    console.debug(error)
    throw new HTTPException(500, { message: `Failed to delete database "${database}". ${(error as Error).message}` })
  }
  return {}
}
