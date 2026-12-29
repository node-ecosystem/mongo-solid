import type { JSX } from '@solidjs/web'
import type { Component, StoreSetter } from 'solid-js'

import IconImport from '@/components/Icons/IconImport'
import apiCall from './functions/apiCall'

const ImportCollectionButton: Component<{
  collection: string
  data: DataDB | DataCollection
  setData: StoreSetter<any>
  // Show only the icon on small screens
  compact?: boolean
}> = (props) => {
  const onChange: JSX.ChangeEventHandlerUnion<HTMLInputElement, Event> = async (event) => {
    event.preventDefault()

    const { files } = event.target

    if (!files || files.length !== 1) {
      return
    }

    const formData = new FormData()
    formData.append('file', files[0])
    formData.append('database', props.data.selectedDatabase)
    formData.append('collection', props.collection)

    // Let the browser set the correct Content-Type for multipart/form-data
    const response = await apiCall('/api/collectionImport', formData, props.setData, undefined, false)
    if (response) {
      props.setData((draft) => {
        draft.success = `${response.insertedCount} document(s) inserted`
      })
    }
  }

  return (
    <form id="fileinfo" name="fileinfo" enctype="multipart/form-data" method="post">
      <label
        for={`file-input-${props.collection}`}
        class="btn w-full bg-yellow-600 whitespace-nowrap btn-sm"
        title="Import a JSON array, NDJSON (.ndjson, .jsonl) or CSV file"
        aria-label="Import JSON/CSV"
      >
        <IconImport />

        <p class={props.compact ? 'hidden sm:block' : undefined}>Import JSON/CSV</p>
      </label>

      <input
        id={`file-input-${props.collection}`}
        class="hidden"
        type="file"
        accept=".json, .ndjson, .jsonl, .csv"
        onChange={onChange}
      />
    </form>
  )
}

export default ImportCollectionButton
