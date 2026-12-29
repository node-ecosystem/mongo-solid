import type { Component, StoreSetter } from 'solid-js'

import apiCall from '@/components/common/functions/apiCall'
import IconCompact from '@/components/Icons/IconCompact'

const CompactCollectionButton: Component<{
  collection: string
  data: DataCollection
  setData: StoreSetter<any>
}> = (props) => {
  return (
    <button class="btn w-full bg-red-700 py-0.5 text-white btn-sm" onClick={() => apiCall(
      '/api/collectionCompact',
      { database: props.data.selectedDatabase, collection: props.collection },
      props.setData,
      { success: 'Collection compacted!' }
    )}>
      <IconCompact /> Compact
    </button>
  )
}

export default CompactCollectionButton
