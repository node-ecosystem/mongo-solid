import { createPagination } from '@solid-primitives/pagination'
import { type Component, createEffect, createMemo, For, reconcile, Show, untrack } from 'solid-js'
import { navigate, reload } from 'vike-lite/client/router'
import { useData, useUrl } from 'vike-lite-solid'

import buildQuery from '@/components/common/functions/buildQuery'
import DeleteDialog from '@/components/common/DeleteDialog'
import ExportCollectionButton from '@/components/common/ExportCollectionButton'
import ImportCollectionButton from '@/components/common/ImportCollectionButton'
import CompactCollectionButton from './CompactCollectionButton'
import StatsHint from '@/components/common/StatsHint'
import StatsTable from '@/components/common/StatsTable'
import apiCall from '@/components/common/functions/apiCall'
import SearchDocuments from './SearchDocuments'
import DocumentList from './DocumentList'
import IndexTable from './IndexTable'
import SaveDialog from './SaveDialog'
import RenameCollection from './RenameCollection'
import { getInitialColumnsHeader, getNextSort, removeColumnFromSortQp } from './functions/functionsSort'
import fetchWithRetries from '@/components/utils/fetchWithRetries'

const DOC_STRING_TEMPLATE_DOCUMENT = `{
  _id: ObjectId()
}`
const DOC_STRING_TEMPLATE_INDEX = `{
  key: 1
}`

const getLastPage = (pageSize: number, totalCount: number): number => {
  return Math.ceil(totalCount / pageSize)
}

const CollectionPage: Component<DataCollection> = () => {
  const url = useUrl()
  // The page stays mounted across client-side navigations, so follow the URL
  const search = createMemo(() => Object.fromEntries(new URLSearchParams(url().search)) as QueryParameter)
  const [data, setData] = useData<DataCollection>()
  const columnsHeader = createMemo<ColumnsHeader>(() => getInitialColumnsHeader(data.columns, search()))

  //#region Pagination
  const pages = createMemo(() => getLastPage(data.documentsPerPage, data.count))
  const [paginationProps, page, setPage] = createPagination(() => ({
    pages: pages(),
    // Only read once: later URL changes are applied by the effect below
    initialPage: untrack(() => Number(search().page) || 1),
    firstContent: '«',
    lastContent: '»',
    nextContent: '›',
    prevContent: '‹'
  }))

  // Keep the current page in sync on back- and forward navigation
  createEffect(
    () => Number(search().page) || 1,
    (urlPage) => {
      // setPage reads the pagination options to clamp the page
      untrack(() => setPage(urlPage))
    }
  )

  const getNewSortQp = (column: string): string => {
    const nextSort = getNextSort(columnsHeader()[column])
    const newSortQp = nextSort === true ? column : (nextSort === false ? `-${column}` : '')
    // Remove existing sort for current column
    const finalSortQp = []
    const currentSort = search().sort
    if (currentSort) {
      const cleanSortQp = removeColumnFromSortQp(currentSort, column)
      if (cleanSortQp) {
        finalSortQp.push(cleanSortQp)
      }
    }
    if (newSortQp) {
      finalSortQp.push(newSortQp)
    }

    return finalSortQp.join(',')
  }

  const doQuery = async ({ page, sort, column }: DoQueryParams) => {
    // TODO add Component with id back-to-top-anchor
    // goToTopPage
    // document.querySelector('#back-to-top-anchor')!.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const query = {
      ...search(),
      ...(page && { page })
    } as QueryParameter
    if (sort || column) {
      query.sort = sort || getNewSortQp(column!)
      if (!query.sort) {
        // The new sort is empty, delete here to be more solid
        delete query.sort
      }
    } else {
      delete query.sort
    }

    const res = await fetchWithRetries('/api/pageDocument', JSON.stringify({
      database: data.selectedDatabase,
      collection: data.selectedCollection,
      ...query
    }))
    const { count, columns, docs } = await res!.json()
    if (page) {
      setPage(page)
    }
    setData((draft) => {
      draft.count = count
      // Diff instead of replacing: the columns are mostly the same between pages
      reconcile(columns, 'id')(draft.columns)
      draft.docs = docs
    })

    // Update route path (no reload)
    const queryString = buildQuery(query)
    const newUrl = `/db/${data.selectedDatabase}/${data.selectedCollection}${queryString ? `?${queryString}` : ''}`
    await navigate(newUrl, { pageContext: { search: queryString } })
  }

  const PaginationBoxComponent: Component = () => (
    <Show when={pages() > 1}>
      <div class="flex justify-center p-1.5">
        <div class="flex">
          <For each={paginationProps()}>
            {(paginationProps) => (
              <button
                class="btn btn-sm"
                aria-label={paginationProps['aria-label']}
                disabled={page() === paginationProps.page}
                onClick={async () => {
                  await doQuery({
                    page: paginationProps.page!,
                    sort: search().sort
                  })
                }}
              >
                {paginationProps.children}
              </button>
            )}
          </For>
        </div>
      </div>
    </Show>
  )
  //#endregion

  const handleSaveAddDocument = async (doc: string, dialogRef: HTMLDialogElement) => {
    const response = await apiCall(
      '/api/documentCreate',
      { database: data.selectedDatabase, collection: data.selectedCollection, doc },
      setData
    )
    if (response) {
      dialogRef.close()
      const message = `Document "${response.insertedId}" added!`
      await reload()
      setData((draft) => {
        draft.success = message
      })
    }
  }

  const handleSaveAddIndex = async (doc: string, dialogRef: HTMLDialogElement) => {
    const response = await apiCall(
      '/api/collectionCreateIndex',
      { database: data.selectedDatabase, collection: data.selectedCollection, doc },
      setData
    )
    if (response) {
      dialogRef.close()
      const message = `Index "${response.indexName}" created!`
      await reload()
      setData((draft) => {
        draft.success = message
      })
    }
  }

  const handleSaveDeleteAllDocuments = async () => {
    const { key, value, type, query } = search()
    await apiCall(
      '/api/collectionDelete',
      {
        database: data.selectedDatabase,
        collection: data.selectedCollection,
        query: { key, value, type, query }
      },
      setData
    )
    await reload()
  }

  const handleSaveDeleteCollection = async () => {
    await apiCall(
      '/api/collectionDelete',
      { database: data.selectedDatabase, collection: data.selectedCollection },
      setData,
      (() => {
        // Remove database from global database to update viewing databases
        const indexToRemove = data.collections.indexOf(data.selectedCollection)
        return {
          collections: [
            ...data.collections.slice(0, indexToRemove),
            ...data.collections.slice(indexToRemove + 1)
          ],
          success: `Collection "${data.selectedCollection}" deleted!`
        }
      })()
    )
    navigate(`/db/${data.selectedDatabase}`)
  }

  return (
    <div>
      <h1 class="py-2 text-2xl wrap-anywhere">Viewing Collection: <b>{data.selectedCollection}</b></h1>

      <SearchDocuments data={data} />

      <Show when={!data.options.readOnly}>
        <div class="my-1 flex flex-wrap gap-2">
          <SaveDialog
            title="Add Document"
            label="New Document"
            template={DOC_STRING_TEMPLATE_DOCUMENT}
            handleSave={handleSaveAddDocument}
          />

          <SaveDialog
            title="Add Index"
            message="A document that contains the field and value pairs where the field is the index key. 1 for an ascending and -1 for a descending index."
            label="New Index"
            template={DOC_STRING_TEMPLATE_INDEX}
            handleSave={handleSaveAddIndex}
          />
        </div>

        <Show when={data.count > 0}>
          <div class="my-2">
            <DeleteDialog
              title="Delete All Documents"
              message={`Are you sure you want to delete all ${data.count} documents?`}
              label={`Delete all ${data.count} documents retrieved`}
              handleDelete={handleSaveDeleteAllDocuments}
            />
          </div>
        </Show>
      </Show>

      <PaginationBoxComponent />

      <Show
        when={data.docs.length > 0}
        fallback={(
          <p class="my-2 rounded-box border border-base-300 p-6 text-center text-base-content/60">
            {search().key || search().query ? 'No documents match this search.' : 'This collection is empty.'}
          </p>
        )}
      >
        <div class="my-2 overflow-x-auto rounded-box border border-base-300">
          <DocumentList
            columnsHeader={columnsHeader()}
            doQuery={doQuery}
            data={data}
            setData={setData}
          />
        </div>
      </Show>

      <PaginationBoxComponent />

      <Show when={!data.options.readOnly}>
        <RenameCollection data={data} setData={setData} />
      </Show>

      <h6 class="px-2 py-3 font-extrabold text-base-content/60">Operations</h6>

      {/* Each button takes an equal share of the row, and they wrap on small screens */}
      <div class="flex flex-wrap gap-1 *:min-w-36 *:flex-1">
        <Show when={!data.options.noExport}>
          <div>
            <ExportCollectionButton
              label="Export JSON"
              url="/api/collectionExport"
              collection={data.selectedCollection}
              query={search()}
              data={data}
              setData={setData}
            />
          </div>

          <div>
            <ExportCollectionButton
              label="Export NDJSON"
              url="/api/collectionExportNdjson"
              collection={data.selectedCollection}
              query={search()}
              data={data}
              setData={setData}
            />
          </div>

          <div>
            <ExportCollectionButton
              label="Export CSV"
              url="/api/collectionExportCsv"
              collection={data.selectedCollection}
              query={search()}
              data={data}
              setData={setData}
            />
          </div>
        </Show>

        <Show when={!data.options.readOnly}>
          <div>
            <ImportCollectionButton collection={data.selectedCollection} data={data} setData={setData} />
          </div>

          <div>
            <CompactCollectionButton collection={data.selectedCollection} data={data} setData={setData} />
          </div>
        </Show>

        <Show when={!data.options.noDelete}>
          <div>
            <DeleteDialog
              title="Delete Collection"
              message="Be careful! You are about to delete the collection (all documents will be deleted)"
              value={data.selectedCollection}
              label="Delete"
              fullWidth
              enableInput
              handleDelete={handleSaveDeleteCollection}
            />
          </div>
        </Show>
      </div>

      <div class="mb-2">
        <Show when={data.stats} fallback={<StatsHint label="Collection statistics and indexes" />}>
          <div class="my-2 overflow-x-auto rounded-box border border-base-300">
            <StatsTable label="Collection Stats" fields={data.stats} />
          </div>

          <div class="my-2 overflow-x-auto rounded-box border border-base-300">
            <IndexTable data={data} setData={setData} />
          </div>
        </Show>
      </div>
    </div>
  )
}

export default CollectionPage
