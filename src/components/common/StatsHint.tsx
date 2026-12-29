import type { Component } from 'solid-js'

// Shown in place of the statistics, which need admin access
const StatsHint: Component<{ label: string }> = (props) => {
  return (
    <p class="px-2 py-3 text-sm text-base-content/60">
      {props.label} are shown with admin access: set <code>ME_CONFIG_MONGODB_ENABLE_ADMIN=true</code>.
    </p>
  )
}

export default StatsHint
