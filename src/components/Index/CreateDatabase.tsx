import { type Component, Show, type StoreSetter } from 'solid-js'

import CreateForm from '@/components/common/CreateForm'
import apiCall from '@/components/common/functions/apiCall'
import isValidDatabaseName from '@/utils/validations/isValidDatabaseName'

const CreateDatabase: Component<{
  data: DataIndex
  setData: StoreSetter<any>
}> = (props) => {
  return (
    <table class="table mb-2">
      <thead>
        <tr>
          <th class="p-0"><h6><b>Databases</b></h6></th>

          <th class="p-0">
            <span class="text-right">
              <Show when={!props.data.options.readOnly}>
                <CreateForm
                  entity="Database"
                  isValidInput={(input) => isValidDatabaseName(input)}
                  onButtonClick={(database: string) => apiCall(
                    '/api/databaseCreate',
                    { database },
                    props.setData,
                    // Add database to global databases to update viewing databases
                    {
                      databases: [...props.data.databases, database].toSorted((a, b) => a.localeCompare(b)),
                      success: `Database "${database}" created!`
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

export default CreateDatabase
