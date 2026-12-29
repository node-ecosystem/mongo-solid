import type { AbstractCursor, Document } from 'mongodb'

export type FakeCall = {
  method: string
  database: string
  collection?: string
  args: any[]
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

/**
Installs a fake client as `globalThis.mongo`, so the API handlers run without a MongoDB server.
Operations are recorded in the returned list instead of being executed; `docs` is what reads return.
*/
export const installFakeMongo = ({ database = 'testdb', collections = ['test/items'], docs = [] as Document[] } = {}) => {
  const calls: FakeCall[] = []

  const record = (call: Omit<FakeCall, 'args'>, getResult: (...args: any[]) => unknown) => {
    return async (...args: any[]) => {
      calls.push({ ...call, args })
      return getResult(...args)
    }
  }

  const getCollection = (databaseName: string, collection: string) => {
    const on = (method: string, getResult: (...args: any[]) => unknown) => record({ method, database: databaseName, collection }, getResult)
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
      find: (...args: any[]) => {
        calls.push({ method: 'find', database: databaseName, collection, args })
        return fakeCursor(docs)
      },
      aggregate: (...args: any[]) => {
        calls.push({ method: 'aggregate', database: databaseName, collection, args })
        return fakeCursor(docs)
      }
    }
  }

  const client = {
    db: (databaseName = database) => ({
      databaseName,
      listCollections: () => ({ toArray: async () => collections.map((name) => ({ name })) }),
      collection: (collection: string) => getCollection(databaseName, collection),
      createCollection: record({ method: 'createCollection', database: databaseName }, () => ({})),
      dropDatabase: record({ method: 'dropDatabase', database: databaseName }, () => true),
      command: record({ method: 'command', database: databaseName }, () => ({ session: { success: true } }))
    })
  }

  globalThis.mongo = {
    clients: [{ client, adminDb: null, connectionName: 'connection0', info: {} }],
    mongoClient: client,
    // Filled the way connectClient() does, as some handlers read them before connecting
    connections: { [database]: {} },
    collections: { [database]: collections }
  } as unknown as Mongo

  return calls
}

export const uninstallFakeMongo = () => {
  Reflect.deleteProperty(globalThis, 'mongo')
}
