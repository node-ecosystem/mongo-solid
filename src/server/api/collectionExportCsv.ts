import exportCollection, { type ExportParameters } from '@/server/utils/exportCollection'
import { generateCollectionCsv } from '@/server/utils/generateCollectionCsv'

export default function collectionExportCsv(parameters: ExportParameters) {
  return exportCollection(parameters, { generate: generateCollectionCsv, contentType: 'text/csv', extension: 'csv' })
}
