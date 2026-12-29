import type { Component } from 'solid-js'

import NavBarDesktop from './NavBarDesktop'
import NavBarMobile from './NavBarMobile'

const NavBar: Component<{ data: DataLayout }> = (props) => {
  return (
    // Theme colors: a dark bar with light text in the light theme as in the dark one
    <nav class="bg-neutral text-neutral-content shadow-lg" aria-label="Main">
      <div class="md:hidden">
        <NavBarMobile data={props.data} />
      </div>

      {/* Same side padding as the Layout */}
      <div class="hidden md:block px-24">
        <NavBarDesktop data={props.data} />
      </div>
    </nav>
  )
}

export default NavBar
