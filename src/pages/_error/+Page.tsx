import { usePageContext } from 'vike-lite-solid'

export default function Page() {
  const pageContext = usePageContext()
  return (
    <div class="py-8 text-center">
      <h1 class="text-4xl font-bold">{pageContext.is404 ? '404' : '500'}</h1>

      <p class="py-4 wrap-anywhere">
        {pageContext.errorMessage ?? (pageContext.is404 ? 'Page Not Found' : 'Internal Server Error')}
      </p>

      <a class="btn" href="/">Back to the databases</a>
    </div>
  )
}
