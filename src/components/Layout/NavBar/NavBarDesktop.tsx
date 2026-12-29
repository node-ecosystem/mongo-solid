import type { Component } from 'solid-js'

import Brand from './Brand'
import MenuList from './MenuList'

const NavBarDesktop: Component<{ data: DataLayout }> = (props) => {
  return (
    <div class="flex items-center gap-x-2 px-8 py-1">
      <Brand data={props.data} />

      <MenuList data={props.data} />
    </div>
  )
}

export default NavBarDesktop
