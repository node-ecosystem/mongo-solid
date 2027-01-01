import { HTTPException } from 'hono/http-exception'
import { type Db, MongoClient } from 'mongodb'

import config, { type MongoDb } from '@/server/config'
import { getConnectionOptions, getMongoOAuthConfigError } from '@/server/mongoOAuth'
import { isHiddenDatabase } from '@/utils/hiddenDatabases'

/**
* Global is used here to maintain a cached connection across hot reloads
* in development. This prevents connections growing exponentially
* during API Route usage.
*/

// update the collections list
function getDatabases() {
  return Object.keys(globalThis.mongo.connections).toSorted((a, b) => a.localeCompare(b))
}

async function updateCollections(dbConnection: Connection) {
  if (!dbConnection.fullName) {
    console.error('Received db instead of db connection')
    return /* [] */
  }
  const collections = await dbConnection.db.listCollections().toArray()
  const names = []
  for (const { name } of collections) {
    names.push(name)
  }
  globalThis.mongo.collections[dbConnection.fullName] = names.toSorted((a, b) => a.localeCompare(b))
  // return collections
}

// update database list
function addConnection(info: ClientInfo, db: Db, dbName: string): Connection {
  const fullName = globalThis.mongo.clients.length > 1
    ? `${info.connectionName}_${dbName}`
    : dbName
  const connection = {
    info,
    dbName,
    fullName,
    db
  }
  globalThis.mongo.connections[fullName] = connection
  return connection
}

async function updateDatabases() {
  globalThis.mongo.connections = {}
  globalThis.mongo.collections = {}
  await Promise.all(
    globalThis.mongo.clients.map(async (clientInfo: ClientInfo) => {
      if (clientInfo.adminDb) {
        const allDbs = await clientInfo.adminDb.listDatabases()
        for (const database of allDbs.databases) {
          const dbName = database.name
          if (dbName && !isHiddenDatabase(clientInfo.info, dbName)) {
            const connection = addConnection(clientInfo, clientInfo.client.db(dbName), dbName)

            await updateCollections(connection)
          }
        }
      } else {
        const dbConnection = clientInfo.client.db()
        const dbName = dbConnection.databaseName
        if (!isHiddenDatabase(clientInfo.info, dbName)) {
          const connection = addConnection(clientInfo, dbConnection, dbName)
          await updateCollections(connection)
        }
      }
      globalThis.mongo.databases = getDatabases()
    })
  )
}

async function openConnections() {
  const oauthConfigError = await getMongoOAuthConfigError()
  if (oauthConfigError) throw new Error(oauthConfigError)

  // database connections
  const connections = Array.isArray(config.mongodb) ? config.mongodb : [config.mongodb]
  const results = await Promise.allSettled(connections.map(async (connectionInfo: MongoDb, index: number) => {
    const { connectionString, connectionName, admin } = connectionInfo
    if (!connectionString) throw new Error(`Missing connectionString for connection ${index}`)
    try {
      const client = await MongoClient.connect(connectionString, getConnectionOptions(connectionInfo))
      const adminDb = admin ? client.db().admin() : null
      return {
        adminDb,
        client,
        connectionName: connectionName || `connection${index}`,
        info: connectionInfo
      }
    } catch (error) {
      console.error(`Could not connect to database using connectionString: ${connectionString.replace(/(mongo.*?:\/\/.*?:).*?@/, '$1****@')}"`)
      throw error
    }
  }))
  const clients = results.filter((result) => result.status === 'fulfilled').map((result) => result.value)
  const failure = results.find((result) => result.status === 'rejected')
  if (failure) {
    // The next attempt opens them all again
    await Promise.all(clients.map(({ client }) => client.close()))
    throw failure.reason
  }
  const [client] = clients
  globalThis.mongo = {
    clients,
    mainClient: client,
    adminDb: client.adminDb,
    mongoClient: client.client
  } as Mongo
  await updateDatabases()
}

// The first connection while it is being made: the requests arriving meanwhile wait for it
const pending: { connection?: Promise<void> } = {}

async function openPendingConnections() {
  try {
    await openConnections()
  } finally {
    pending.connection = undefined
  }
}

export async function connectClient() {
  if (globalThis.mongo) {
    await updateDatabases()
    await Promise.all(
      Object.values(globalThis.mongo.connections).map((connection) => updateCollections(connection))
    )
    return
    // return globalThis.mongo.mongoClient
  }

  pending.connection ??= openPendingConnections()
  await pending.connection
}

/**
Returns the database listed under this name. With several connections the name carries the
prefix of its connection and the database may be on any of the clients, so it cannot be
opened from the main client. A name that is not listed, such as a database about to be
created, goes to the main client, unless the whitelist or the blacklist of that one hides it.
*/
export function getDb(database: string): Db {
  const listed = globalThis.mongo.connections[database]?.db
  if (listed) return listed
  if (isHiddenDatabase(globalThis.mongo.clients[0].info, database)) {
    throw new HTTPException(403, { message: `Database "${database}" is hidden by the whitelist or the blacklist` })
  }
  return globalThis.mongo.mongoClient.db(database)
}
