import { type Component, Show } from 'solid-js'
import { useData, useUrl } from 'vike-lite-solid'

import StatsHint from '@/components/common/StatsHint'
import StatsTable from '@/components/common/StatsTable'
import ShowBuckets from './ShowBuckets'
import ShowCollections from './ShowCollections'

const DatabasePage: Component<DataDB> = () => {
  const [data, setData] = useData<DataDB>()

  const url = useUrl()

  return (
    <div>
      <h1 class="py-2 text-2xl wrap-anywhere">Viewing Database: <b>{data.selectedDatabase}</b></h1>

      <ShowCollections query={data.options.noExport ? undefined : Object.fromEntries(new URLSearchParams(url().search)) as QueryParameter} data={data} setData={setData} />

      <Show when={data.options.gridFSEnabled}>
        <ShowBuckets data={data} />
      </Show>

      {/* TODO Create GridFS Bucket */}

      <div class="mb-2">
        <Show when={data.stats} fallback={<StatsHint label="Database statistics" />}>
          <div class="my-2 overflow-x-auto rounded-box border border-base-300">
            <StatsTable label="Database Stats" fields={data.stats!} />
          </div>
        </Show>
      </div>
    </div>
  )
}

export default DatabasePage
