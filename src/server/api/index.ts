import collectionCompact from './collectionCompact'
import collectionCreate from './collectionCreate'
import collectionCreateIndex from './collectionCreateIndex'
import collectionDelete from './collectionDelete'
import collectionDeleteIndex from './collectionDeleteIndex'
import collectionExport from './collectionExport'
import collectionExportCsv from './collectionExportCsv'
import collectionExportNdjson from './collectionExportNdjson'
import collectionImport from './collectionImport'
import collectionRename from './collectionRename'
import databaseCreate from './databaseCreate'
import databaseDelete from './databaseDelete'
import documentCreate from './documentCreate'
import documentDelete from './documentDelete'
import documentUpdate from './documentUpdate'
import gridfsDelete from './gridfsDelete'
import gridfsUpload from './gridfsUpload'
import pageDocument from './pageDocument'

export default {
  collectionCompact,
  collectionCreate,
  collectionCreateIndex,
  collectionDelete,
  collectionDeleteIndex,
  collectionExport,
  collectionExportCsv,
  collectionExportNdjson,
  collectionImport,
  collectionRename,
  databaseCreate,
  databaseDelete,
  documentCreate,
  documentDelete,
  documentUpdate,
  gridfsDelete,
  gridfsUpload,
  pageDocument
}

export type ApiRoutesMap = {
  [K in keyof typeof import('./index').default as `/api/${K}`]: {
    body: Parameters<typeof import('./index').default[K]>[0]
    response: Awaited<ReturnType<typeof import('./index').default[K]>>
  }
}
