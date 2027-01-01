/**
Basic, sign-in form and OpenID Connect authentication of every page and API call.

Unlike the password of `options.auth`, they apply whatever `NODE_ENV` is: enabled means enabled.
The configuration is read on each request, as the middleware sets it after this module is imported.
*/
import type { MiddlewareHandler } from 'hono'
import { basicAuth } from 'hono/basic-auth'
import { csrf } from 'hono/csrf'

import { getAuthStrategyError, isBasicAuth, isFormAuth, isOidcAuth } from './authStrategy'
import config from './config'
import { requireFormAuth } from './formAuth'
import { getMongoOAuthConfigError } from './mongoOAuth'
import { getOidcConfigError, requireOidcAuth } from './oidc'

// Why the authentication, of the visitors or to MongoDB, cannot work as configured
export async function getAuthConfigError(load?: () => Promise<unknown>) {
  return getAuthStrategyError() ?? await getOidcConfigError(load) ?? await getMongoOAuthConfigError(load)
}

// Never let a request through because of a strategy which cannot be followed
const refuseWrongStrategy: MiddlewareHandler = (_c, next) => {
  const error = getAuthStrategyError()
  if (error) throw new Error(error)
  return next()
}

const requireBasicAuth: MiddlewareHandler = (c, next) => {
  if (!isBasicAuth()) return next()
  const { username, password } = config.basicAuth
  return basicAuth({ username, password, realm: 'Mongo Solid' })(c, next)
}

const checkOrigin = csrf()

// Browsers send the credentials of a visitor with the forms another site posts here too
const refuseCrossSiteForms: MiddlewareHandler = (c, next) => {
  return isBasicAuth() || isFormAuth() || isOidcAuth() ? checkOrigin(c, next) : next()
}

export function authentication(baseUrl: string) {
  const normalized = `/${baseUrl}/`.replaceAll(/\/{2,}/g, '/')
  return [refuseWrongStrategy, requireBasicAuth, refuseCrossSiteForms, requireFormAuth(normalized), requireOidcAuth(normalized)] as const
}
