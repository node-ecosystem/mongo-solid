/**
Which authentications are in force, from `authStrategy` and the older `useBasicAuth` and
`useOidcAuth`. There is no strategy to turn them off: a typo cannot open an instance up.
*/
import config from './config'

const STRATEGIES = new Set(['basic', 'form', 'oidc'])

export const isFormAuth = () => config.authStrategy === 'form'
// The form takes the place of the prompt of the browser, for the same username and password
export const isBasicAuth = () => !isFormAuth() && (config.useBasicAuth || config.authStrategy === 'basic')
export const isOidcAuth = () => config.useOidcAuth || config.authStrategy === 'oidc'

export function getAuthStrategyError() {
  const { authStrategy } = config
  if (authStrategy && !STRATEGIES.has(authStrategy)) return `ME_CONFIG_AUTH_STRATEGY (authStrategy) must be basic, form or oidc, not "${authStrategy}".`
  if (isFormAuth() && isOidcAuth()) return 'The sign-in form and OpenID Connect both use the login and logout paths: enable one of the two.'
}
