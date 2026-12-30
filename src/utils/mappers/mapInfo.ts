import { bytesToSize } from './mapUtils'

// TODO add global lock time stats and replica set stats
export const mapServerStats = (serverStatus: ServerStatus) => ({
  dbHost: {
    label: 'Hostname',
    value: serverStatus.host
  },
  dbVersion: {
    label: 'MongoDB Version',
    value: serverStatus.version
  },
  uptime: {
    label: 'Uptime',
    value: `${serverStatus.uptime} seconds ${serverStatus.uptime > 86400
      ? `(${Math.floor(serverStatus.uptime / 86400)} days)`
      : ''}`
  },
  nodeVersion: {
    label: 'Node Version',
    value: process.versions.node
  },
  serverTime: {
    label: 'Server Time',
    value: serverStatus.localTime.toUTCString()
  },
  v8Version: {
    label: 'V8 Version',
    value: process.versions.v8
  },
  currentConnections: {
    label: 'Current Connections',
    value: serverStatus.connections.current
  },
  availableConnections: {
    label: 'Available Connections',
    value: serverStatus.connections.available
  },
  ...('globalLock' in serverStatus && {
    ...('activeClients' in serverStatus.globalLock && {
      activeClients: {
        label: 'Active Clients',
        value: serverStatus.globalLock.activeClients.total
      },
      clientsReading: {
        label: 'Clients Reading',
        value: serverStatus.globalLock.activeClients.readers
      },
      clientsWriting: {
        label: 'Clients Writing',
        value: serverStatus.globalLock.activeClients.writers
      }
    }),
    ...('currentQueue' in serverStatus.globalLock && {
      queuedOperations: {
        label: 'Queued Operations',
        value: serverStatus.globalLock.currentQueue.total
      },
      readLockQueue: {
        label: 'Read Lock Queue',
        value: serverStatus.globalLock.currentQueue.readers
      },
      writeLockQueue: {
        label: 'Write Lock Queue',
        value: serverStatus.globalLock.currentQueue.writers
      }
    })
  }),
  totalInserts: {
    label: 'Total Inserts',
    value: serverStatus.opcounters.insert
  },
  totalQueries: {
    label: 'Total Queries',
    value: serverStatus.opcounters.query
  },
  totalUpdates: {
    label: 'Total Updates',
    value: serverStatus.opcounters.update
  },
  totalDeletes: {
    label: 'Total Deletes',
    value: serverStatus.opcounters.delete
  }
})

export const mapDatabaseStats = (dbStats: DbStats) => ({
  avgObjSize: {
    label: 'Average Document Size',
    value: bytesToSize(dbStats.avgObjSize || 0)
  },
  collections: {
    label: 'Total Collections (incl. system.namespaces)',
    value: dbStats.collections
  },
  dataSize: {
    label: 'Data Size',
    value: bytesToSize(dbStats.dataSize)
  },
  indexes: {
    label: 'Total Indexes',
    value: dbStats.indexes
  },
  indexSize: {
    label: 'Index Size',
    original: dbStats.indexSize,
    value: bytesToSize(dbStats.indexSize)
  },
  objects: {
    label: 'Total Documents',
    value: dbStats.objects
  },
  storageSize: {
    label: 'Storage Size',
    original: dbStats.storageSize,
    value: bytesToSize(dbStats.storageSize)
  }
})

export const mapStorageStats = (storageStats: CollStats['storageStats']) => ({
  count: {
    label: 'Documents',
    value: storageStats.count
  },
  size: {
    label: 'Total doc size',
    value: bytesToSize(storageStats.size)
  },
  avgObjSize: {
    label: 'Average doc size',
    value: bytesToSize(storageStats.avgObjSize)
  },
  storageSize: {
    label: 'Pre-allocated size',
    value: bytesToSize(storageStats.storageSize)
  },
  nindexes: {
    label: 'Indexes',
    value: storageStats.nindexes
  },
  totalIndexSize: {
    label: 'Total index size',
    value: bytesToSize(storageStats.totalIndexSize)
  }
})
