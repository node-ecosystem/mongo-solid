import { Show, type Component, type StoreSetter } from 'solid-js'

import CreateForm from '@/components/common/CreateForm'
import apiCall from '@/components/common/functions/apiCall'
import isValidCollectionName from '@/utils/validations/isValidCollectionName'

const CreateCollection: Component<{
  data: DataDB
  setData: StoreSetter<DataDB>
}> = (props) => {
  return (
    <table class="table mb-2">
      <thead>
        <tr>
          <th class="p-0"><h6><b>Collections</b></h6></th>

          <th class="p-0">
            <span class="text-right">
              <Show when={!props.data.options.readOnly}>
                <CreateForm
                  entity="Collection"
                  isValidInput={(input) => isValidCollectionName(input, props.data.collections)}
                  onButtonClick={(collection: string) => apiCall(
                    '/api/collectionCreate',
                    { collection, database: props.data.selectedDatabase },
                    props.setData,
                    // Add database to global collections to update viewing collections
                    {
                      collections: [...props.data.collections, collection].toSorted((a, b) => a.localeCompare(b)),
                      success: `Collection "${collection}" created!`
                    }
                  )}
                />
              </Show>
            </span>
          </th>
        </tr>
      </thead>
    </table>
  )
}

export default CreateCollection
