import type { PageContextServer } from 'vike-lite'

import config from '@/server/config'
import { IS_PRODUCTION } from '../../config.default'

export function getIsAuthorized(pageContext: PageContextServer): boolean {
  const { enabled, authCookieKey, authCookiePassword } = config.options.auth
  // Without authentication there is no cookie to ask for
  if (!IS_PRODUCTION || !enabled) return true
  const isAuthorized = (pageContext.headers as Headers).get('cookie')?.includes(`${authCookieKey}=${authCookiePassword}`) === true
  return isAuthorized
}
