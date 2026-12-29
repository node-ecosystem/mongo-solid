import { For, createSignal, type Component } from 'solid-js'

import IconSearch from '@/components/Icons/IconSearch'
import SearchAdvanced from './SearchAdvanced'
import SearchSimple from './SearchSimple'

const SearchDocuments: Component<{
  data: DataCollection
}> = (props) => {
  const [activeTab, setActiveTab] = createSignal<number>(() => (props.data.queryParameters.query || props.data.queryParameters.projection) ? 1 : 0)

  const SEARCH_LABELS = {
    Simple: <SearchSimple data={props.data} />,
    Advanced: <SearchAdvanced data={props.data} />
  }

  return (
    <div class="my-2">
      <div role="tablist" class="tabs tabs-lift tabs-xs">
        <For each={Object.keys(SEARCH_LABELS)}>{(label, index) => (
          <a
            role="tab"
            class={`tab ${activeTab() === index() ? ' tab-active bg-blue-500' : 'bg-base-300 hover:bg-blue-300'}`}
            onClick={() => setActiveTab(index())}
          >
            <IconSearch />

            {label}
          </a>
        )}</For>
      </div>

      <div>
        <For each={Object.values(SEARCH_LABELS)}>
          {(content, index) => (
            <div
              role="tabpanel"
              class={`tab-content rounded-r-lg rounded-b-lg bg-base-200 px-2 py-3 sm:px-6 sm:py-4 ${activeTab() === index() ? 'block' : 'hidden'}`}
            >
              {content}
            </div>
          )}
        </For>
      </div>
    </div>

  )
}

export default SearchDocuments
