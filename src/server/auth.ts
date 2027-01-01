/**
Basic and OpenID Connect authentication of every page and API call.

Unlike the password of `options.auth`, they apply whatever `NODE_ENV` is: enabled means enabled.
The configuration is read on each request, as the middleware sets it after this module is imported.
*/
import type { MiddlewareHandler } from 'hono'
import { basicAuth } from 'hono/basic-auth'
import { csrf } from 'hono/csrf'

import config from './config'
import { requireOidcAuth } from './oidc'

export { getOidcConfigError as getAuthConfigError } from './oidc'

const requireBasicAuth: MiddlewareHandler = (c, next) => {
  if (!config.useBasicAuth) return next()
  const { username, password } = config.basicAuth
  return basicAuth({ username, password, realm: 'Mongo Solid' })(c, next)
}

const checkOrigin = csrf()

// Browsers send the credentials of a visitor with the forms another site posts here too
const refuseCrossSiteForms: MiddlewareHandler = (c, next) => {
  return config.useBasicAuth || config.useOidcAuth ? checkOrigin(c, next) : next()
}

export function authentication(baseUrl: string) {
  const normalized = `/${baseUrl}/`.replaceAll(/\/{2,}/g, '/')
  return [requireBasicAuth, refuseCrossSiteForms, requireOidcAuth(normalized)] as const
}
