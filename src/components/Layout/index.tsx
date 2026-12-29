import '@/styles/styles.css'
import '@/styles/tailwind.css'
import '@/styles/speed-highlight.css'

import { type ParentComponent, Show } from 'solid-js'
import { useData } from 'vike-lite-solid'

import NavBar from './NavBar'
import Alerts from './Alerts'
import Login from './Login'
import { useManagerAuth } from '../utils/hooks/useManagerAuth'

export const Layout: ParentComponent = (props) => {
  const [data] = useData<DataLayout>()
  const { isAuthorized, login } = useManagerAuth(() => data.isAuthorized)

  const App = () => (
    <>
      {/* Outside <main>: the header and the navigation are not content of the page */}
      <header class="sticky top-0 z-40">
        <NavBar data={data} />
      </header>

      {/* Same side padding as the nav bar (NavBarMobile on small screens, NavBar from md), so the content lines up with it */}
      <main class="px-2 md:px-24">
        {/* On an element without padding: padding would count towards the maximum width */}
        <div class="max-w-7xl">
          {/*
            To test:
            - navigate to /db/<DB>/<COL>
            - click view doc to navigate to /db/<DB>/<COL>/<DOC>
            - change the doc
            - click BackButton
            - the alert should appear if it works
          */}
          <Alerts data={data} />

          {props.children}
        </div>
      </main>
    </>
  )

  return (
    <Show when={!data.options.auth.enabled || isAuthorized()} fallback={<Login login={login} />}>
      <App />
    </Show>
  )
}
