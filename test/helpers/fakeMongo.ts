import type { AbstractCursor, Document } from 'mongodb'

export type FakeCall = {
  connection: string
  method: string
  database: string
  collection?: string
  args: any[]
}

type FakeConnection = {
  connectionName?: string
  // Database of the connection string
  database?: string
  collections?: string[]
  // What reads return
  docs?: Document[]
}

// Stand-in for a driver cursor, with only what the export generators use
export const fakeCursor = (docs: Document[]) => {
  const create = (): object => ({
    clone: create,
    close: async () => {},
    async* [Symbol.asyncIterator]() {
      yield* docs
    }
  })
  return create() as AbstractCursor<Document>
}

const createFakeClient = (calls: FakeCall[], connection: string, { database = 'testdb', collections = ['test/items'], docs = [] }: FakeConnection) => {
  const record = (call: Omit<FakeCall, 'connection' | 'args'>, getResult: (...args: any[]) => unknown) => {
    return async (...args: any[]) => {
      calls.push({ connection, ...call, args })
      return getResult(...args)
    }
  }

  const getCollection = (databaseName: string, collection: string) => {
    const on = (method: string, getResult: (...args: any[]) => unknown) => record({ method, database: databaseName, collection }, getResult)
    const getCursor = (method: string) => (...args: any[]) => {
      calls.push({ connection, method, database: databaseName, collection, args })
      return fakeCursor(docs)
    }
    return {
      insertOne: on('insertOne', (doc: Document) => ({ insertedId: doc._id })),
      insertMany: on('insertMany', (inserted: Document[]) => ({ insertedCount: inserted.length })),
      deleteOne: on('deleteOne', () => ({ deletedCount: 1 })),
      deleteMany: on('deleteMany', () => ({ deletedCount: 1 })),
      drop: on('drop', () => true),
      dropIndex: on('dropIndex', () => ({})),
      createIndex: on('createIndex', () => 'index_1'),
      rename: on('rename', () => ({})),
      findOne: on('findOne', () => docs[0] ?? null),
      replaceOne: on('replaceOne', () => ({})),
      find: getCursor('find'),
      aggregate: getCursor('aggregate')
    }
  }

  return {
    db: (databaseName = database) => ({
      databaseName,
      listCollections: () => ({ toArray: async () => collections.map((name) => ({ name })) }),
      collection: (collection: string) => getCollection(databaseName, collection),
      createCollection: record({ method: 'createCollection', database: databaseName }, () => ({})),
      dropDatabase: record({ method: 'dropDatabase', database: databaseName }, () => true),
      command: record({ method: 'command', database: databaseName }, () => ({ session: { success: true } }))
    })
  }
}

/**
Installs fake clients as `globalThis.mongo`, one per connection (a single one by default), so
the API handlers run without a MongoDB server. Operations are recorded in the returned list
instead of being executed.
*/
export const installFakeMongo = (...connections: FakeConnection[]) => {
  const calls: FakeCall[] = []

  const clients = (connections.length > 0 ? connections : [{}]).map((connection, index) => {
    const connectionName = connection.connectionName ?? `connection${index}`
    return { client: createFakeClient(calls, connectionName, connection), adminDb: null, connectionName, info: {} }
  })

  globalThis.mongo = { clients, mongoClient: clients[0].client } as unknown as Mongo

  return calls
}

export const uninstallFakeMongo = () => {
  Reflect.deleteProperty(globalThis, 'mongo')
}
