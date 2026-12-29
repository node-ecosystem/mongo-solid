import exportCollection, { type ExportParameters } from '@/server/utils/exportCollection'
import { generateCollectionJson } from '@/server/utils/generateCollectionJson'

export default function collectionExport(parameters: ExportParameters) {
  return exportCollection(parameters, { generate: generateCollectionJson, contentType: 'application/json', extension: 'json' })
}
