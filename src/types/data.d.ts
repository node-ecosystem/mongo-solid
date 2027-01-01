type DataCumulative = {
  isAuthorized: boolean
  options: import('@/server/clientOptions').ClientOptions
  databases: import('@/server/db').MongoDatabases
  selectedDatabase: string | undefined
  selectedCollection: string | undefined
  selectedDocument: string | undefined
  success: string | undefined
  warning: string | undefined
  error: string | undefined
}

type DataIndex = {
  stats?: ServerStats
} & DataCumulative

type DataDB = {
  title: string
  stats?: DBStats
  collections: import('@/server/db').MongoCollections[string]
  selectedDatabase: string
} & DataCumulative

type EnrichedDocs = (MongoDocument & {
  _id: string
  sub_type?: number
})[]

type DataCollection = {
  title: string
  stats?: CollectionStats
  indexes?: import('mongodb').IndexDescriptionInfo[]
  collections: import('@/server/db').MongoCollections[string]
  selectedDatabase: string
  selectedCollection: string
  docs: EnrichedDocs
  columns: string[]
  count: number
  documentsPerPage: number
  queryParameters: QueryParameter
} & DataCumulative

type DataDocument = {
  title: string
  docString: string
  _id: string
  subtype?: number
  collections: import('@/server/db').MongoCollections[string]
  selectedDatabase: string
  selectedCollection: string
  selectedDocument: string
} & DataCumulative

type BucketFile = {
  // The `_id`, in Extended JSON
  id: string
  filename: string
  size: string
  uploadDate: string
  contentType?: string
  metadata?: object
}

type DataBucket = {
  title: string
  bucketName: string
  collections: import('@/server/db').MongoCollections[string]
  selectedDatabase: string
  files: BucketFile[]
  count: number
  page: number
  pages: number
} & DataCumulative

type DataLayout = DataIndex | DataDB | DataCollection | DataDocument | DataBucket
