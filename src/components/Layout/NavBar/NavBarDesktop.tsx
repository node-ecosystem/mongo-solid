import type { Component } from 'solid-js'

import Brand from './Brand'
import MenuList from './MenuList'

const NavBarDesktop: Component<{ data: DataLayout }> = (props) => {
  return (
    // Same side padding as the Layout
    <div class="flex items-center gap-x-2 px-24 py-1">
      <Brand data={props.data} />

      <MenuList data={props.data} />
    </div>
  )
}

export default NavBarDesktop
