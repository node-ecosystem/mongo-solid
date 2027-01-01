import assert from 'node:assert/strict'
import { after, afterEach, describe, it, mock } from 'node:test'

import { MongoClient, type MongoClientOptions } from 'mongodb'

import { getAuthConfigError } from '@/server/auth'
import config from '@/server/config'
import { connectClient } from '@/server/db'
import { getConnectionOptions, getMongoOAuthConfigError } from '@/server/mongoOAuth'

import { CLIENT_ID, CLIENT_SECRET, startFakeIdp } from '../helpers/fakeIdp'

const idp = await startFakeIdp()
const originalOAuth = config.mongodb.oauth

const enable = (oauth: Partial<typeof originalOAuth> = {}) => {
  config.mongodb.oauth = { ...originalOAuth, issuer: idp.issuer, clientID: CLIENT_ID, clientSecret: CLIENT_SECRET, ...oauth }
}

const requestToken = (options: MongoClientOptions) => {
  const callback = options.authMechanismProperties!.OIDC_CALLBACK!
  return callback({ version: 1, timeoutContext: new AbortController().signal })
}

describe('OAuth login to MongoDB', () => {
  afterEach(() => {
    mock.restoreAll()
    config.mongodb.oauth = originalOAuth
    idp.tokenRequests.length = 0
    Reflect.deleteProperty(globalThis, 'mongo')
  })

  after(() => idp.close())

  it('leaves the options of a connection without it as they are', async () => {
    assert.equal(getConnectionOptions(config.mongodb), config.mongodb.connectionOptions)
    assert.equal(await getMongoOAuthConfigError(), undefined)
  })

  it('gives the driver the access token of the client credentials grant', async () => {
    enable({ tokenParams: { scope: 'mongodb', audience: undefined } })
    const options = getConnectionOptions(config.mongodb)!

    assert.deepEqual(await requestToken(options), { accessToken: 'token-1', expiresInSeconds: 300 })
    // An expired token is replaced by asking again
    assert.equal((await requestToken(options)).accessToken, 'token-2')
    assert.deepEqual(idp.tokenRequests[0], { grant_type: 'client_credentials', scope: 'mongodb' })
  })

  it('is accepted by the driver with a connection string naming a database', () => {
    enable()
    const { credentials } = new MongoClient('mongodb://localhost/sales', getConnectionOptions(config.mongodb)).options

    assert.equal(credentials!.mechanism, 'MONGODB-OIDC')
    assert.equal(credentials!.source, '$external')
  })

  it('is used to connect', async () => {
    enable()
    const { connectionString } = config.mongodb
    config.mongodb.connectionString = 'mongodb://localhost/sales'
    const connect = mock.method(MongoClient, 'connect', async () => { throw new Error('stop here') })
    mock.method(console, 'error', () => {})

    try {
      await assert.rejects(connectClient, /stop here/)
    } finally {
      config.mongodb.connectionString = connectionString
    }

    assert.equal((connect.mock.calls[0].arguments as unknown[] as [string, MongoClientOptions])[1].authMechanism, 'MONGODB-OIDC')
  })

  it('refuses to start or connect while a setting is missing', async () => {
    enable({ issuer: undefined })

    assert.match((await getAuthConfigError())!, /ME_CONFIG_MONGODB_OAUTH_ISSUER/)
    await assert.rejects(connectClient, /ME_CONFIG_MONGODB_OAUTH_ISSUER/)
  })

  it('reports the optional openid-client package when it is not installed', async () => {
    enable()
    mock.method(console, 'error', () => {})

    const error = await getMongoOAuthConfigError(() => Promise.reject(new Error('Cannot find package')))

    assert.match(error!, /"openid-client"/)
  })
})
