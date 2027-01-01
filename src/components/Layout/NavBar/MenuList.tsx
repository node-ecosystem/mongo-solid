import { For, Show, type Component } from 'solid-js'

import IconChevron from '@/components/Icons/IconChevron'
import { withBase } from '@/utils/withBase'

const ITEM_CLASS = 'flex items-center gap-1 rounded-md px-2 py-1 text-sm hover:bg-current/10'

/**
The current database or collection, with the list to switch to another one.
In the bar the list drops down below its name; in the drawer it unfolds in place.
*/
const Switcher: Component<{
  label: string
  items: string[]
  current?: string
  getHref: (item: string) => string
  vertical?: boolean
  onNavigate?: () => void
}> = (props) => {
  let detailsRef: HTMLDetailsElement | undefined

  const close = () => {
    if (detailsRef) detailsRef.open = false
  }

  return (
    <div class={props.vertical ? 'flex flex-col' : 'flex items-center'}>
      <Show when={props.current}>
        <a class={ITEM_CLASS} href={props.getHref(props.current!)} onClick={() => props.onNavigate?.()}>
          {props.label}:

          <Show when={props.vertical}>
            <b class="truncate" title={props.current}>{props.current}</b>
          </Show>
        </a>
      </Show>

      <details
        class={`group${props.vertical ? '' : ' relative'}`}
        ref={detailsRef}
        // The drop-down closes when the focus leaves it: a click elsewhere, or tabbing away
        onFocusOut={(event) => {
          if (!props.vertical && !event.currentTarget.contains(event.relatedTarget as Node | null)) close()
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && detailsRef?.open) {
            // Only this list: the drawer around it stays open
            event.stopPropagation()
            close()
            detailsRef.querySelector('summary')?.focus()
          }
        }}
      >
        <summary class={`${ITEM_CLASS} cursor-pointer list-none select-none [&::-webkit-details-marker]:hidden`}>
          <Show when={!props.vertical && props.current} fallback={<span>{props.label}s ({props.items.length})</span>}>
            <b class="max-w-40 truncate lg:max-w-64" title={props.current}>{props.current}</b>
          </Show>

          <IconChevron />
        </summary>

        <ul
          // Focusable, so that clicking its padding or scrollbar does not count as leaving it
          tabindex="-1"
          class={`menu flex-nowrap overflow-y-auto p-1 outline-none ${props.vertical
            ? 'max-h-[40vh] w-full'
            : 'absolute top-full left-0 z-50 mt-1 max-h-[70vh] w-max max-w-[90vw] rounded-box bg-base-100 text-base-content shadow-xl'}`}
        >
          <For each={props.items}>
            {(item) => (
              <li>
                <a
                  class={`w-full${item === props.current ? ' menu-active' : ''}`}
                  href={props.getHref(item)}
                  aria-current={item === props.current ? 'true' : undefined}
                  onClick={() => {
                    close()
                    props.onNavigate?.()
                  }}
                >
                  {item}
                </a>
              </li>
            )}
          </For>
        </ul>
      </details>
    </div>
  )
}

const MenuList: Component<{
  data: DataLayout
  // Stacked for the drawer, instead of in a row for the bar
  vertical?: boolean
  onNavigate?: () => void
}> = (props) => {
  // Only the pages below a database carry its collections
  const collections = () => ('collections' in props.data && props.data.collections) || []

  const getDatabaseHref = (database: string) => withBase(`/db/${encodeURIComponent(database)}`)

  return (
    <div class={props.vertical ? 'flex flex-col gap-2' : 'flex min-w-0 flex-1 flex-wrap items-center gap-x-2'}>
      <Switcher
        label="Database"
        items={props.data.databases}
        current={props.data.selectedDatabase}
        getHref={getDatabaseHref}
        vertical={props.vertical}
        onNavigate={props.onNavigate}
      />

      <Show when={props.data.selectedDatabase}>
        <Switcher
          label="Collection"
          items={collections()}
          current={props.data.selectedCollection}
          getHref={(collection) => `${getDatabaseHref(props.data.selectedDatabase!)}/${encodeURIComponent(collection)}`}
          vertical={props.vertical}
          onNavigate={props.onNavigate}
        />
      </Show>

      <Show when={props.data.selectedDocument}>
        <span class="flex min-w-0 items-center gap-1 px-2 py-1 text-sm">
          Document:

          <b class={props.vertical ? 'truncate' : 'max-w-40 truncate lg:max-w-64'} title={props.data.selectedDocument}>
            {props.data.selectedDocument}
          </b>
        </span>
      </Show>

      <Show when={props.data.options.useOidcAuth || props.data.options.useSignInForm}>
        {/* Answered by the server: `external` keeps the router from taking it for a page */}
        <a class={`${ITEM_CLASS}${props.vertical ? '' : ' ml-auto'}`} href={withBase('/logout')} rel="external">Sign out</a>
      </Show>
    </div>
  )
}

export default MenuList
