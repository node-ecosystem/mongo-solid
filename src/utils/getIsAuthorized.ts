import type { PageContextServer } from 'vike-lite'

import { ConfigDefault, IS_PRODUCTION } from '../../config.default'

const { enabled: isAuthEnabled, authCookieKey, authCookiePassword } = ConfigDefault.options.auth

export function getIsAuthorized(pageContext: PageContextServer): boolean {
  // Without authentication there is no cookie to ask for
  if (!IS_PRODUCTION || !isAuthEnabled) return true
  const isAuthorized = (pageContext.headers as Headers).get('cookie')?.includes(`${authCookieKey}=${authCookiePassword}`) === true
  return isAuthorized
}
