/**
Logs Mongo Solid in to MongoDB with an OAuth 2.0 access token in place of a password
(`MONGODB-OIDC`). The token is obtained with the client credentials grant. The driver keeps it,
and asks for another one when the server finds it expired.
*/
import type { MongoClientOptions } from 'mongodb'

import config, { type MongoDb } from './config'
import { discoverProvider, isHttpUrl, loadOpenIdClient } from './openidClient'

// One of these settings is enough to ask for the token: a forgotten one is then reported
const isEnabled = (oauth: MongoDb['oauth'] | undefined) => Boolean(oauth?.issuer || oauth?.clientID || oauth?.clientSecret)

// Why the OAuth login of a connection cannot work as configured, if one has it
export async function getMongoOAuthConfigError(load: () => Promise<unknown> = loadOpenIdClient): Promise<string | undefined> {
  const oauthSettings = [config.mongodb].flat().map(({ oauth }) => oauth).filter((oauth) => isEnabled(oauth))
  if (oauthSettings.length === 0) return

  for (const { issuer, clientID, clientSecret } of oauthSettings) {
    const missing = Object.entries({
      'ME_CONFIG_MONGODB_OAUTH_ISSUER (mongodb.oauth.issuer)': issuer,
      'ME_CONFIG_MONGODB_OAUTH_CLIENTID (mongodb.oauth.clientID)': clientID,
      'ME_CONFIG_MONGODB_OAUTH_CLIENTSECRET (mongodb.oauth.clientSecret)': clientSecret
    }).filter(([, value]) => !value).map(([name]) => name)
    if (missing.length > 0) return `The OAuth login to MongoDB needs ${missing.join(', ')}.`
    if (!isHttpUrl(issuer)) return 'ME_CONFIG_MONGODB_OAUTH_ISSUER (mongodb.oauth.issuer) must be an http or https URL.'
  }

  try {
    await load()
  } catch (error) {
    console.error(error)
    return 'The OAuth login to MongoDB needs the optional dependency "openid-client", which could not be loaded: install it with "npm install openid-client".'
  }
}

// More token parameters than the ones of the environment can be given to the middleware
type OAuth = Omit<MongoDb['oauth'], 'tokenParams'> & { tokenParams?: Record<string, string | undefined> }

async function requestToken({ issuer, clientID, clientSecret, clientAuthMethod, tokenParams = {} }: OAuth) {
  const openid = await loadOpenIdClient()
  const provider = await discoverProvider(issuer!, clientID!, clientSecret!, clientAuthMethod)
  const parameters = Object.fromEntries(Object.entries(tokenParams).filter(([, value]) => value)) as Record<string, string>
  const tokens = await openid.clientCredentialsGrant(provider, parameters)
  // The driver refuses a result with any other property
  return { accessToken: tokens.access_token, expiresInSeconds: tokens.expires_in }
}

// The options of the driver for a connection
export function getConnectionOptions({ connectionOptions, oauth }: MongoDb): MongoClientOptions | undefined {
  if (!isEnabled(oauth)) return connectionOptions
  const options: MongoClientOptions = { ...connectionOptions }
  return {
    ...options,
    authMechanism: 'MONGODB-OIDC',
    authMechanismProperties: { ...options.authMechanismProperties, OIDC_CALLBACK: () => requestToken(oauth) }
  }
}
