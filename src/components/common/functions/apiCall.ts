import { reconcile, type StoreSetter } from 'solid-js'

import type { ApiRoutesMap } from '@/server/api'
import { HEADERS } from '@/components/utils/getHeaders'
import { withBase } from '@/utils/withBase'

type BaseStore = { error?: string | null;[key: string]: any }

const apiCall = async <U extends keyof ApiRoutesMap, TStore extends BaseStore>(
  url: U,
  body: ApiRoutesMap[U]['body'] | FormData,
  setData: StoreSetter<TStore>,
  newData?: Partial<TStore>,
  addHeaders = true
): Promise<ApiRoutesMap[U]['response'] | undefined> => {
  try {
    // 1. Handle FormData safely (do not stringify it)
    const isFormData = body instanceof FormData
    const finalHeaders = addHeaders ? { ...HEADERS } : undefined
    if (isFormData && finalHeaders && 'Content-Type' in finalHeaders) delete (finalHeaders as any)['Content-Type']

    const fetchBody = isFormData ? body : JSON.stringify(body)
    const response = await fetch(withBase(url), {
      method: 'POST',
      headers: finalHeaders,
      body: fetchBody
    })

    if (response.ok) {
      if (newData) {
        setData((draft: BaseStore) => {
          for (const [key, value] of Object.entries(newData)) {
            // Diff lists instead of replacing them, as they are mostly the same
            if (Array.isArray(value) && Array.isArray(draft[key])) reconcile(value, 'id')(draft[key])
            else draft[key] = value
          }
        })
      }
      const contentType = response.headers.get('content-type') || ''
      const isAttachment = response.headers.get('content-disposition')?.includes('attachment')

      if (!isAttachment && contentType.includes('application/json')) {
        const data = await response.json() as ApiRoutesMap[U]['response']
        return data
      }

      return response as unknown as ApiRoutesMap[U]['response']
    }

    let errorMsg = 'Unknown error'
    const contentType = response.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      const errData = await response.json()
      errorMsg = errData.error || errorMsg
    } else {
      errorMsg = await response.text()
    }
    setData((draft) => {
      draft.error = errorMsg
    })
  } catch (error) {
    setData((draft) => {
      draft.error = (error as Error).message
    })
  }
}

export default apiCall
