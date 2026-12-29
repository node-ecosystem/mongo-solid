import exportCollection, { type ExportParameters } from '@/server/utils/exportCollection'
import { generateCollectionNdjson } from '@/server/utils/generateCollectionNdjson'

export default function collectionExportNdjson(parameters: ExportParameters) {
  return exportCollection(parameters, { generate: generateCollectionNdjson, contentType: 'application/x-ndjson', extension: 'ndjson' })
}
