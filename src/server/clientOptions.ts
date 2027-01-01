import { isFormAuth, isOidcAuth } from '@/server/authStrategy'
import config from '@/server/config'

/**
The options sent to the browser, picked one by one.

They are part of the page data, which is embedded in the HTML of every visitor, logged in or
not. The configuration itself must never be sent: it holds the password. An option the
interface needs has to be added here.
*/
export const getClientOptions = () => {
  const { readOnly, noDelete, noExport, gridFSEnabled, auth } = config.options
  return {
    readOnly,
    noDelete,
    noExport,
    gridFSEnabled,
    auth: { enabled: auth.enabled },
    // For the link to sign out
    useOidcAuth: isOidcAuth(),
    useSignInForm: isFormAuth()
  }
}

export type ClientOptions = ReturnType<typeof getClientOptions>
