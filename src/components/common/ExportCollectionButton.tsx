import type { Component, StoreSetter } from 'solid-js'

import apiCall from '@/components/common/functions/apiCall'
import IconExport from '@/components/Icons/IconExport'

const ExportCollectionButton: Component<{
  label: string
  url: '/api/collectionExport' | '/api/collectionExportNdjson' | '/api/collectionExportCsv'
  collection: string
  query: QueryParameter
  data: DataDB | DataCollection
  setData: StoreSetter<any>
  // Show only the icon on small screens
  compact?: boolean
}> = (props) => {
  return (
    <button class="btn w-full bg-yellow-600 whitespace-nowrap btn-sm" title={props.label} aria-label={props.label} onClick={async () => {
      const response = await apiCall(
        props.url,
        {
          query: props.query,
          database: props.data.selectedDatabase,
          collection: props.collection
        },
        props.setData
      )
      if (response) {
        const blob = await response.blob()
        const url = globalThis.URL.createObjectURL(blob)

        // Create a temporary link and trigger download
        const a = document.createElement('a')
        a.href = url
        a.download = response.headers.get('filename')! // Set filename
        document.body.append(a)
        a.click()
        a.remove()

        // Release URL object
        globalThis.URL.revokeObjectURL(url)
      }
    }}>
      <IconExport />

      <span class={props.compact ? 'hidden sm:inline' : undefined}>{props.label}</span>
    </button>
  )
}

export default ExportCollectionButton
