import { createSignal, type Component, type StoreSetter } from 'solid-js'

import apiCall from '@/components/common/functions/apiCall'
import isValidCollectionName from '@/utils/validations/isValidCollectionName'

const RenameCollection: Component<{
  data: DataCollection
  setData: StoreSetter<any>
}> = (props) => {
  let buttonRef: HTMLButtonElement | undefined
  const [newName, setNewName] = createSignal('')

  return (
    <div class="my-2 flex flex-wrap items-center gap-2">
      <h6 class="px-2 font-extrabold text-base-content/60">Rename Collection</h6>

      <label class="input min-w-48 flex-1">
        <span class="label">{props.data.selectedDatabase} .</span>

        <input
          type="text"
          placeholder={props.data.selectedCollection}
          aria-label="New collection name"
          value={newName()}
          onInput={(event) => setNewName(event.currentTarget.value.trim())}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              buttonRef!.click()
            }
          }}
        />
      </label>

      <button
        class="btn btn-primary"
        ref={buttonRef}
        disabled={!!isValidCollectionName(newName(), props.data.collections).error}
        onClick={async () => {
          await apiCall(
            '/api/collectionRename',
            {
              database: props.data.selectedDatabase,
              collection: props.data.selectedCollection,
              newCollection: newName()
            },
            props.setData,
            (() => {
              // Replace collection from global database to update viewing databases
              const indexToRemove = props.data.collections.indexOf(props.data.selectedCollection)
              return {
                collections: [
                  ...props.data.collections.slice(0, indexToRemove),
                  ...props.data.collections.slice(indexToRemove + 1),
                  newName()
                ].toSorted((a, b) => a.localeCompare(b)),
                selectedCollection: newName(),
                success: `Collection renamed to "${newName()}"!`
              }
            })()
          )
          setNewName('')
        }}
      >
        Rename Collection
      </button>
    </div>
  )
}

export default RenameCollection
