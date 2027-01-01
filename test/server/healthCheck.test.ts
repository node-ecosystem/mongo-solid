import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, mock } from 'node:test'

import { Hono } from 'hono'
import { MongoClient } from 'mongodb'

import config from '@/server/config'
import { healthCheck } from '@/server/healthCheck'

const app = new Hono()
  .use(healthCheck('/app/'))
  .all('*', (c) => c.text('next'))

const fakeClient = {
  db: () => ({ databaseName: 'shop', listCollections: () => ({ toArray: async () => [] }) })
}

const originalConnections = config.mongodb
const originalPath = config.healthCheck.path
const setConnections = (mongodb: unknown) => {
  (config as { mongodb: unknown }).mongodb = mongodb
}

describe('healthCheck', () => {
  let isReachable: boolean
  let connect: ReturnType<typeof mock.method>

  beforeEach(() => {
    isReachable = true
    setConnections({ connectionString: 'mongodb://host/shop' })
    connect = mock.method(MongoClient, 'connect', async () => {
      if (!isReachable) throw new Error('connect ECONNREFUSED')
      return fakeClient
    })
    mock.method(console, 'error', () => {})
  })

  afterEach(() => {
    mock.restoreAll()
    setConnections(originalConnections)
    config.healthCheck.path = originalPath
    Reflect.deleteProperty(globalThis, 'mongo')
  })

  it('answers 503 without details until MongoDB is reached, then 200', async () => {
    isReachable = false
    const down = await app.request('/app/status')

    assert.equal(down.status, 503)
    assert.deepEqual(await down.json(), { status: 'error', error: 'No MongoDB connection' })

    isReachable = true
    const up = await app.request('/app/status')

    assert.equal(up.status, 200)
    assert.deepEqual(await up.json(), { status: 'ok' })
  })

  it('opens one connection for the probes arriving together and after', async () => {
    await Promise.all([app.request('/app/status'), app.request('/app/status', { method: 'HEAD' })])
    await app.request('/app/status')

    assert.equal(connect.mock.callCount(), 1)
  })

  it('answers at the configured path below the base URL, and leaves the other requests alone', async () => {
    config.healthCheck.path = '/health/live'

    assert.equal((await app.request('/app/health/live')).headers.get('content-type'), 'application/json')
    for (const [path, method] of [['/app/status', 'GET'], ['/health/live', 'GET'], ['/app/health/live', 'POST']]) {
      assert.equal(await (await app.request(path, { method })).text(), 'next', `${method} ${path}`)
    }
  })
})
