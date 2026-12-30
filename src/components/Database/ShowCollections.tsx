import { For, Show, type Component, type StoreSetter } from 'solid-js'

import DeleteDialog from '@/components/common/DeleteDialog'
import ExportCollectionButton from '@/components/common/ExportCollectionButton'
import ImportCollectionButton from '@/components/common/ImportCollectionButton'
import apiCall from '@/components/common/functions/apiCall'
import IconVisibility from '@/components/Icons/IconVisibility'
import { withBase } from '@/utils/withBase'
import CreateCollection from './CreateCollection'

const ShowCollections: Component<{
  query?: QueryParameter
  data: DataDB
  setData: StoreSetter<DataDB>
}> = (props) => {
  const getCollectionHref = (collection: string) => withBase(`/db/${encodeURIComponent(props.data.selectedDatabase)}/${encodeURIComponent(collection)}`)


  return (
    <div class="my-2 rounded-box border border-base-300">
      <CreateCollection data={props.data} setData={props.setData} />

      <Show when={props.data.collections.length === 0}>
        <p class="p-6 text-center text-base-content/60">This database has no collections.</p>
      </Show>

      <table class="table">
        <tbody>
          <For each={props.data.collections}>
            {(collection) => {
              return (
                <tr>
                  <td class="p-0.5">
                    <a
                      class="btn w-full bg-green-600 whitespace-nowrap btn-sm"
                      href={getCollectionHref(collection)}
                      aria-label={`View ${collection}`}
                    >
                      <IconVisibility />

                      <span class="hidden sm:inline">View</span>
                    </a>
                  </td>

                  <Show when={!props.data.options.noExport}>
                    <td class="p-0.5">
                      <ExportCollectionButton
                        label="Export JSON"
                        url="/api/collectionExport"
                        collection={collection}
                        query={props.query!}
                        data={props.data}
                        setData={props.setData}
                        compact
                      />
                    </td>
                  </Show>

                  <Show when={!props.data.options.readOnly}>
                    <td class="p-0.5">
                      <ImportCollectionButton collection={collection} data={props.data} setData={props.setData} compact />
                    </td>
                  </Show>

                  {/* The name takes the room left, and wraps instead of spilling over its neighbours */}
                  <td class="w-full p-0.5">
                    <a class="btn h-auto min-h-8 w-full py-1 wrap-anywhere" href={getCollectionHref(collection)}>
                      <h6>{collection}</h6>
                    </a>
                  </td>

                  <Show when={!props.data.options.noDelete}>
                    <td class="p-0.5">
                      <DeleteDialog
                        title="Delete Collection"
                        message="Be careful! You are about to delete the collection (all documents will be deleted)"
                        value={collection}
                        label="Delete"
                        fullWidth
                        enableInput
                        compact
                        handleDelete={() => apiCall(
                          '/api/collectionDelete',
                          { database: props.data.selectedDatabase, collection },
                          props.setData,
                          (() => {
                            // Remove database from global database to update viewing databases
                            const indexToRemove = props.data.collections.indexOf(collection)
                            return {
                              collections: [
                                ...props.data.collections.slice(0, indexToRemove),
                                ...props.data.collections.slice(indexToRemove + 1)
                              ],
                              success: `Collection "${collection}" deleted!`
                            }
                          })()
                        )}
                      />
                    </td>
                  </Show>
                </tr>
              )
            }}
          </For>
        </tbody>
      </table>
    </div>
  )
}

export default ShowCollections
