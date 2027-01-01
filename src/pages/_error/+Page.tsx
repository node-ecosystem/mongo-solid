import { useData, usePageContext } from 'vike-lite-solid'

import { withBase } from '@/utils/withBase'

export default function Page() {
  const pageContext = usePageContext()
  const [data] = useData<DataLayout | undefined>()

  // The sign-in form is a page of the server, not of the router, which ends here when the session
  // expires between two pages. The server never renders this one for it, so it cannot loop
  if (data?.options?.useSignInForm && globalThis.location?.pathname === withBase('/login')) {
    globalThis.location.reload()
  }

  return (
    <div class="py-8 text-center">
      <h1 class="text-4xl font-bold">{pageContext.is404 ? '404' : '500'}</h1>

      <p class="py-4 wrap-anywhere">
        {pageContext.errorMessage ?? (pageContext.is404 ? 'Page Not Found' : 'Internal Server Error')}
      </p>

      <a class="btn" href={withBase('/')}>Back to the databases</a>
    </div>
  )
}
