import type { Component } from 'solid-js'

import IconMongo from '@/components/Icons/IconMongo'

const Brand: Component<{
  data: DataLayout
  onNavigate?: () => void
}> = (props) => {
  return (
    <a
      class="flex shrink-0 items-center gap-2 rounded-md px-2 py-1 text-lg font-bold hover:bg-current/10"
      href="/"
      aria-current={props.data.selectedDatabase ? undefined : 'page'}
      onClick={() => props.onNavigate?.()}
    >
      <IconMongo />

      Mongo Solid
    </a>
  )
}

export default Brand
