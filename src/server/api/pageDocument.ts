import { HTTPException } from 'hono/http-exception'

import config from '@/server/config'
import { connectClient, getDb } from '@/server/db'
import getColumnsAndSetDocs from '@/utils/mappers/getColumnsAndSetDocs'
import { getItemsAndCount, getQueryOptions } from '@/utils/queries'
import { checkDatabaseCollection } from '@/utils/validations/serverChecks'

export default async function pageDocument(query: {
  database: string
  collection: string
} & QueryParameter) {
  const { database, collection } = query
  await connectClient()
  const { error } = checkDatabaseCollection(database, collection)
  if (error) throw new HTTPException(404, { message: error })

  const queryOptions = await getQueryOptions(query)
  const _collection = getDb(database).collection(collection)
  const lists = globalThis.mongo.connections[database].info.info
  const { count, items } = await getItemsAndCount(query, queryOptions, _collection, config, lists)
  const { columns, docs } = getColumnsAndSetDocs(items)
  return {
    count,
    columns,
    docs
  }
}
