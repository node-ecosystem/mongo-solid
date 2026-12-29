import type { Component } from 'solid-js'

import IconHamburger from '@/components/Icons/IconHamburger'
import Brand from './Brand'
import MenuList from './MenuList'

const NavBarMobile: Component<{ data: DataLayout }> = (props) => {
  let toggleRef: HTMLInputElement | undefined

  const close = () => {
    if (toggleRef) toggleRef.checked = false
  }

  return (
    <div
      class="drawer"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close()
      }}
    >
      <input id="nav-drawer" class="drawer-toggle" type="checkbox" aria-label="Menu" ref={toggleRef} />

      <div class="drawer-content flex items-center gap-1 px-2 py-1">
        <label for="nav-drawer" class="cursor-pointer rounded-md p-1 hover:bg-current/10" aria-label="Open menu">
          <IconHamburger />
        </label>

        <Brand data={props.data} />
      </div>

      <div class="drawer-side z-50">
        <label for="nav-drawer" class="drawer-overlay" aria-label="Close menu" />

        <div class="flex min-h-full w-80 max-w-[85vw] flex-col gap-2 bg-base-200 p-3 text-base-content">
          <div class="flex items-center justify-between">
            <Brand data={props.data} onNavigate={close} />

            <label for="nav-drawer" class="btn btn-circle btn-ghost btn-sm" aria-label="Close menu">✕</label>
          </div>

          {/* Choosing where to go closes the drawer, which would otherwise stay over the new page */}
          <MenuList data={props.data} onNavigate={close} vertical />
        </div>
      </div>
    </div>
  )
}

export default NavBarMobile
