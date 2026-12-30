import { type Component, For, Show, type StoreSetter } from 'solid-js'

import DeleteDialog from '@/components/common/DeleteDialog'
import apiCall from '@/components/common/functions/apiCall'
import IconVisibility from '@/components/Icons/IconVisibility'
import { withBase } from '@/utils/withBase'
import CreateDatabase from './CreateDatabase'

const ShowDatabases: Component<{
  data: DataIndex
  setData: StoreSetter<any>
}> = (props) => {
  const getDatabaseHref = (database: string) => withBase(`/db/${encodeURIComponent(database)}`)

  return (
    <div class="my-2 rounded-box border border-base-300">
      <CreateDatabase data={props.data} setData={props.setData} />

      <table class="table">
        <tbody>
          <For each={props.data.databases}>
            {(database) => (
              <tr>
                <td class="p-0.5">
                  <a class="btn w-full bg-green-600 whitespace-nowrap btn-sm" href={getDatabaseHref(database)} aria-label={`View ${database}`}>
                    <IconVisibility />

                    <span class="hidden sm:inline">View</span>
                  </a>
                </td>

                {/* The name takes the room left, and wraps instead of spilling over its neighbours */}
                <td class="w-full p-0.5">
                  <a class="btn h-auto min-h-8 w-full py-1 wrap-anywhere" href={getDatabaseHref(database)}>
                    <h6>{database}</h6>
                  </a>
                </td>

                <Show when={!props.data.options.noDelete && !props.data.options.readOnly}>
                  <td class="p-0.5">
                    <DeleteDialog
                      title="Delete Database"
                      message="Be careful! You are about to delete the database (all collections and documents will be deleted)"
                      value={database}
                      label="Delete"
                      fullWidth
                      enableInput
                      compact
                      handleDelete={() => apiCall(
                        '/api/databaseDelete',
                        { database },
                        props.setData,
                        (() => {
                          // Remove database from global database to update viewing databases
                          const indexToRemove = props.data.databases.indexOf(database)
                          return {
                            databases: [
                              ...props.data.databases.slice(0, indexToRemove),
                              ...props.data.databases.slice(indexToRemove + 1)
                            ],
                            success: `Database "${database}" deleted!`
                          }
                        })()
                      )}
                    />
                  </td>
                </Show>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  )
}

export default ShowDatabases
