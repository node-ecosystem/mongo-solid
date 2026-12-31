import { reload } from 'vike-lite/client/router'

import { withBase } from '@/utils/withBase'
import { HEADERS } from '../getHeaders'

/**
The server decides who is authorized, and sends the data of a page only to who is. Logging in
therefore keeps no state here: it loads the page again, and the pages show once the data says so.
Shown before that, they render without their data.
*/
export function useManagerAuth(isAuthorizedByServer: () => boolean) {
  // Resolves with what went wrong, or with nothing once logged in
  const login = async (value: string): Promise<string | undefined> => {
    try {
      const res = await fetch(withBase('/api/login'), {
        method: 'POST',
        headers: HEADERS,
        body: JSON.stringify({ password: value })
      })
      if (!res.ok) return 'Wrong password'

      await reload()
      if (!isAuthorizedByServer()) return 'The login was not kept: browsers only keep its cookie over HTTPS or on localhost.'
    } catch (error) {
      console.error('Login failed', error)
      return 'The server could not be reached. Try again.'
    }
  }

  return {
    isAuthorized: isAuthorizedByServer,
    login
  }
}
