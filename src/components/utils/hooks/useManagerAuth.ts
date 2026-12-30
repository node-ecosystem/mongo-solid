import { createSignal } from 'solid-js'
import { reload } from 'vike-lite/client/router'

import { withBase } from '@/utils/withBase'
import { HEADERS } from '../getHeaders'

export function useManagerAuth(isAuthorizedByServer: () => boolean) {
  const [isAuthorized, setIsAuthorized] = createSignal(isAuthorizedByServer)

  // Resolves with what went wrong, or with nothing once logged in
  const login = async (value: string): Promise<string | undefined> => {
    try {
      const res = await fetch(withBase('/api/login'), {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ password: value })
      })

      if (res.ok) {
        setIsAuthorized(true)
        await reload()
        return
      }
      setIsAuthorized(false)
      return 'Wrong password'
    } catch (error) {
      console.error('Login failed', error)
      setIsAuthorized(false)
      return 'The server could not be reached. Try again.'
    }
  }

  return {
    isAuthorized,
    login
  }
}
