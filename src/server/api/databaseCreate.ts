import { HTTPException } from 'hono/http-exception'

import { connectClient, getDb } from '@/server/db'
import { checkOptions } from '@/utils/validations/serverChecks'

export default async function databaseCreate({ database }: { database: string }) {
  const { error: optionError } = checkOptions({ readOnly: false })
  if (optionError) throw new HTTPException(403, { message: optionError })
  await connectClient()
  // Out of the try: its refusal of a hidden database keeps its status
  const db = getDb(database)
  try {
    await db.createCollection('delete_me')
  } catch (error) {
    console.debug(error)
    throw new HTTPException(500, { message: `Failed to create database "${database}". ${(error as Error).message}` })
  }
  return {}
}
