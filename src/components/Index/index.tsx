import { type Component, Show } from 'solid-js'
import { useData } from 'vike-lite-solid'

import StatsHint from '@/components/common/StatsHint'
import StatsTable from '@/components/common/StatsTable'
import ShowDatabases from './ShowDatabases'

const IndexPage: Component<DataIndex> = () => {
  const [data, setData] = useData<DataIndex>()

  return (
    <div>
      <h1 class="py-2 text-2xl">Mongo Solid</h1>

      <ShowDatabases data={data} setData={setData} />

      <div class="mb-2">
        <Show when={data.stats} fallback={<StatsHint label="Server statistics" />}>
          <div class="my-2 overflow-x-auto rounded-box border border-base-300">
            <StatsTable label="Server Status" fields={data.stats!} />
          </div>
        </Show>
      </div>
    </div>
  )
}

export default IndexPage
