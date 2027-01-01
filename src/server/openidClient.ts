/**
What the sign-in of the visitors and the one to MongoDB share of `openid-client`.
*/
import type * as OpenIdClient from 'openid-client'

// An optional dependency of the package: only loaded when a feature which needs it is enabled
export const loadOpenIdClient = () => import('openid-client')

export const isHttpUrl = (value: string | undefined) => URL.canParse(value!) && ['http:', 'https:'].includes(new URL(value!).protocol)

const providers = new Map<string, Promise<OpenIdClient.Configuration>>()

export async function discoverProvider(issuerUrl: string, clientID: string, clientSecret: string, clientAuthMethod: string | undefined) {
  const openid = await loadOpenIdClient()
  const key = JSON.stringify([issuerUrl, clientID, clientSecret, clientAuthMethod])
  let provider = providers.get(key)
  if (!provider) {
    const issuer = new URL(issuerUrl)
    const clientAuthentication = clientAuthMethod === 'client_secret_post'
      ? openid.ClientSecretPost(clientSecret)
      : openid.ClientSecretBasic(clientSecret)
    provider = openid.discovery(issuer, clientID, undefined, clientAuthentication,
      issuer.protocol === 'http:' ? { execute: [openid.allowInsecureRequests] } : undefined)
    providers.set(key, provider)
  }
  try {
    return await provider
  } catch (error) {
    // Asked again by the next request if the provider could not be reached
    providers.delete(key)
    throw error
  }
}
