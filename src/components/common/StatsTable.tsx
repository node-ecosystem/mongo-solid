import { type Component, For } from 'solid-js'

/**
The statistics as label and value pairs: two pairs per row, one on small screens.
*/
const StatsTable: Component<{ label: string, fields: ServerStats | DBStats | CollectionStats }> = (props) => {
  const stats = () => Object.values(props.fields) as { label: string, value: string | number }[]

  return (
    <div>
      <h6 class="px-2 py-3 font-extrabold text-base-content/60">{props.label}</h6>

      <dl class="grid grid-cols-1 md:grid-cols-2">
        <For each={stats()}>
          {(stat) => (
            <div class="grid grid-cols-2 gap-2 border-t border-base-300 px-2 py-3">
              <dt class="font-bold">{stat.label}</dt>

              <dd class="wrap-anywhere">{stat.value}</dd>
            </div>
          )}
        </For>
      </dl>
    </div>
  )
}

export default StatsTable
