import { HTTPException } from 'hono/http-exception'
import { Binary, BSON, ObjectId, type Sort, type SortDirection } from 'mongodb'

import config from '@/server/config'
import { type DatabaseLists, reachesHiddenDatabase } from '@/utils/hiddenDatabases'
import toBSON from '@/utils/toBSON'

type Projection = {
  [field: string]: number
}
interface QueryOptions {
  limit: number
  projection?: Projection
  skip?: number
  sort?: Sort
  allowDiskUse?: boolean
}
interface StageMatch { $match: MongoDocument }
interface StageSort { $sort: Sort }
interface StageLimit { $limit: number }
interface StageSkip { $skip: number }
interface StageCount { $count: string }
interface StageFacet { $facet: { [name: string]: Pipeline } }
interface StageProject {
  $project: Projection | {
    'metadata.total': { $size: string }
    data: {
      $slice: [string, number] | [string, number, number]
    }
  }
}
type Stage = StageMatch | StageSort | StageLimit | StageSkip | StageCount | StageFacet | StageProject
type Pipeline = Stage[]

// This function as the name suggests attempts to parse
// the free form string in to BSON, since the possibilities of failure
// are higher, this function uses a try..catch
const toSafeBSON = async (string: string) => {
  try {
    return await toBSON(string)
  } catch {
    return
  }
}

const parseObjectId = (string: string) => {
  return /^[\da-f]{24}$/i.test(string) ? new ObjectId(string) : toBSON(string)
}

/**
@param sort example: sort=field1,-field2
*/
const getSort = (sort: string): Sort => {
  if (sort) {
    const outSort: Writeable<Sort> = {}
    const sorts = sort.split(',')
    for (const sortParam of sorts) {
      if (sortParam[0] === '-') {
        outSort[sortParam.slice(1)] = -1 as SortDirection
      } else {
        outSort[sortParam] = 1 as SortDirection
      }
    }
    return outSort
  }
  return {}
}

const getProjection = (projection: string) => {
  return toSafeBSON(projection)
}

export const getQueryOptions = async (query: QueryParameter): Promise<QueryOptions> => {
  const queryOptions: QueryOptions = {
    limit: config.options.documentsPerPage
  }
  if (query.sort) {
    queryOptions.sort = getSort(query.sort)
  }
  if (query.page) {
    queryOptions.skip = (+query.page - 1) * queryOptions.limit
  }
  if (query.projection) {
    queryOptions.projection = await getProjection(query.projection)
  }
  return queryOptions
}

const converters = {
  O: parseObjectId,
  U: (value: string) => new Binary(Buffer.from(value.replaceAll('-', ''), 'hex'), Binary.SUBTYPE_UUID),
  N: Number,
  S: (value: string) => value,
  B: (value: string) => value.toLowerCase() === 'true',
  R: (value: string) => new RegExp(value, 'i'),
  J: JSON.parse
}

/*
 * Builds the Mongo query corresponding to the
 * Simple/Advanced parameters input.
 * Returns {} if no query parameters were passed in request.
 */
export const getQuery = async (query: QueryParameter): Promise<MongoDocument | Pipeline> => {
  const { key, value } = query
  if (key && value) {
    // if it is a simple query

    const { type } = query
    if (type as keyof typeof converters in converters) {
      // 1. fist convert value to its actual type
      const realValue = await converters[type as keyof typeof converters](value)

      // 2. then set query to it
      return { [key]: realValue }
    }
    throw new Error(`Invalid query type: ${type}`)
  }
  const { query: jsonQuery } = query
  if (jsonQuery) {
    // if it is a complex query, take it as is
    const result = await toSafeBSON(jsonQuery)
    if (result) {
      return result as Pipeline
    }
    throw new Error('Query entered is not valid')
  }
  return {}
}

/**
Refuses the pipeline which would write what the restrictions protect, or reach a hidden database.
*/
const checkPipeline = (query: MongoDocument | Pipeline, lists: DatabaseLists) => {
  if (!Array.isArray(query)) return
  // Checked as the server receives it: a Map, which the parser accepts, has no keys of its own
  const stages: any[] = BSON.deserialize(BSON.serialize({ query })).query
  const { readOnly, noDelete } = config.options
  // $out replaces the collection it writes to: it deletes too
  if (stages.some((stage) => (readOnly || noDelete) && stage?.$out !== undefined)) {
    throw new HTTPException(403, { message: '$out is not allowed in read-only and no-delete modes' })
  }
  if (readOnly && stages.some((stage) => stage?.$merge !== undefined)) {
    throw new HTTPException(403, { message: '$merge is not allowed in read-only mode' })
  }
  if (reachesHiddenDatabase(stages, lists)) {
    throw new HTTPException(403, { message: 'The pipeline reaches a database hidden by the whitelist or the blacklist' })
  }
}

const getBaseAggregatePipeline = (pipeline: Pipeline, queryOptions: Pick<QueryOptions, 'sort' | 'projection'>): Pipeline => {
  const baseAggregatePipeline = [...pipeline]
  const { sort, projection } = queryOptions
  if (sort) {
    baseAggregatePipeline.push({ $sort: sort })
  }
  if (projection) {
    baseAggregatePipeline.push({ $project: projection })
  }
  return baseAggregatePipeline
}

export const getSimpleAggregatePipeline = (query: MongoDocument, queryOptions: QueryOptions): Pipeline => {
  const pipeline = Object.keys(query).length > 0 ? [{ $match: query }] : []
  const simpleAggregatePipeline = getBaseAggregatePipeline(pipeline, queryOptions)
  // https://stackoverflow.com/a/24161461/10413113
  const { limit, skip = 0 } = queryOptions
  if (skip === 0) {
    simpleAggregatePipeline.push({ $limit: limit })
  } else {
    simpleAggregatePipeline.push(
      { $limit: limit + skip },
      { $skip: skip }
    )
  }
  return simpleAggregatePipeline
}

export const getComplexAggregatePipeline = (pipeline: Pipeline, queryOptions: QueryOptions): Pipeline => {
  return [
    { $facet: { data: getBaseAggregatePipeline(pipeline, queryOptions) } },
    {
      $project: {
        'metadata.total': { $size: '$data' },
        data: {
          $slice: [
            '$data',
            queryOptions.skip || 0,
            queryOptions.limit
          ]
        }
      }
    }
  ]
}

export const getAggregatePipeline = (pipeline: Pipeline, queryOptions: QueryOptions) => {
  // https://stackoverflow.com/a/48307554/10413113
  const aggregatePipeline = [...pipeline] as Pipeline
  const { sort, projection, limit, skip = 0 } = queryOptions
  if (sort) {
    aggregatePipeline.push({ $sort: sort })
  }
  const items = [
    { $skip: skip },
    { $limit: limit }
  ] as Pipeline
  if (projection) {
    items.push({ $project: projection })
  }
  aggregatePipeline.push({
    $facet: {
      count: [{ $count: 'count' }],
      items
    }
  })
  return aggregatePipeline
}

export const getItemsAndCount = async (
  queryParameters: QueryParameter,
  queryOptions: QueryOptions,
  collection: import('mongodb').Collection<MongoDocument>,
  config: Config,
  lists: DatabaseLists = {}
) => {
  let query = await getQuery(queryParameters)
  checkPipeline(query, lists)
  if (queryParameters.aggregate === 'true' && query.constructor.name === 'Array') {
    if (query.length > 0) {
      const queryAggregate = getAggregatePipeline(query as Pipeline, queryOptions)
      const [{ items, count }] = await collection.aggregate<{
        items: MongoDocument[]
        count: { count: number }[]
      }>(queryAggregate, { allowDiskUse: config.mongodb.allowDiskUse }).toArray()
      return {
        items,
        // $count emits no document when the pipeline matches nothing
        count: count[0]?.count ?? 0
      }
    }
    query = {}
  }

  if (config.mongodb.allowDiskUse && !config.mongodb.awsDocumentDb) {
    queryOptions.allowDiskUse = true
  }

  const [items, count] = await Promise.all([
    // eslint-disable-next-line unicorn/no-array-callback-reference, unicorn/no-array-method-this-argument
    collection.find<MongoDocument>(query as MongoDocument, queryOptions).toArray(),
    // TODO maybe replace count with countDocuments
    // Read related discussion on https://github.com/mongo-express/mongo-express/issues/1518
    collection.count(query as MongoDocument)
  ])
  return {
    items,
    count
  }
}

/**
Cursor over every document of a search, for the exports: the query, sort and projection of
the page, without its paging.
*/
export const getExportCursor = async (
  queryParameters: QueryParameter,
  collection: import('mongodb').Collection<MongoDocument>,
  lists: DatabaseLists = {}
): Promise<import('mongodb').AbstractCursor<MongoDocument>> => {
  const query = await getQuery(queryParameters)
  checkPipeline(query, lists)
  const { sort, projection } = await getQueryOptions(queryParameters)
  const isPipeline = queryParameters.aggregate === 'true' && Array.isArray(query)
  if (isPipeline && query.length > 0) {
    // A pipeline is not a filter: find() rejects it
    return collection.aggregate<MongoDocument>(
      getBaseAggregatePipeline(query, { sort, projection }),
      { allowDiskUse: config.mongodb.allowDiskUse }
    )
  }
  // eslint-disable-next-line unicorn/no-array-callback-reference, unicorn/no-array-method-this-argument
  return collection.find<MongoDocument>(isPipeline ? {} : query as MongoDocument, {
    sort,
    projection,
    ...(config.mongodb.allowDiskUse && !config.mongodb.awsDocumentDb && { allowDiskUse: true })
  })
}
