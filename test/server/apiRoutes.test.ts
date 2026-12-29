import assert from 'node:assert/strict'
import { describe, it, type TestContext } from 'node:test'

import { HTTPException } from 'hono/http-exception'

import api from '@/server/api'
import apiRoutes from '@/server/apiRoutes'

const post = (functionName: string, init: RequestInit = {}) => apiRoutes.request(`/${functionName}`, { method: 'POST', ...init })

const postJson = (functionName: string, payload: unknown) => post(functionName, {
  body: JSON.stringify(payload),
  headers: { 'content-type': 'application/json' }
})

const stubDocumentCreate = (t: TestContext, implementation: (payload: any) => Promise<unknown>) => {
  return t.mock.method(api, 'documentCreate', implementation)
}

describe('POST /api/:functionName', () => {
  // Inherited property names must not be taken for handlers
  for (const functionName of ['unknown', 'constructor', '__proto__']) {
    it(`answers 400 for "${functionName}", which is not an API function`, async () => {
      const response = await postJson(functionName, {})

      assert.equal(response.status, 400)
      assert.deepEqual(await response.json(), { error: 'Function not found' })
    })
  }

  it('calls the function with the JSON body and returns its result', async (t) => {
    const handler = stubDocumentCreate(t, async (payload) => ({ received: payload }))

    const response = await postJson('documentCreate', { database: 'testdb' })

    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { received: { database: 'testdb' } })
    assert.equal(handler.mock.callCount(), 1)
  })

  it('calls the function with the fields and files of a multipart body', async (t) => {
    const handler = stubDocumentCreate(t, async () => ({}))
    const body = new FormData()
    body.append('database', 'testdb')
    body.append('file', new File(['[]'], 'items.json', { type: 'application/json' }))

    await post('documentCreate', { body })

    const [payload] = handler.mock.calls[0].arguments
    assert.equal(payload.database, 'testdb')
    assert.ok(payload.file instanceof File)
  })

  it('refuses other content types without calling the function', async (t) => {
    const handler = stubDocumentCreate(t, async () => ({}))

    const response = await post('documentCreate', { body: 'x', headers: { 'content-type': 'text/plain' } })

    assert.equal(response.status, 400)
    assert.deepEqual(await response.json(), { error: 'Unsupported Content-Type' })
    assert.equal(handler.mock.callCount(), 0)
  })

  // The client shows the `error` field of a failed call
  it('answers with the status and message of an HTTPException', async (t) => {
    t.mock.method(console, 'error', () => {})
    stubDocumentCreate(t, async () => {
      throw new HTTPException(404, { message: 'Database "nope" not found!' })
    })

    const response = await postJson('documentCreate', {})

    assert.equal(response.status, 404)
    assert.deepEqual(await response.json(), { error: 'Database "nope" not found!' })
  })

  it('does not disclose the details of an unexpected error', async (t) => {
    t.mock.method(console, 'error', () => {})
    stubDocumentCreate(t, async () => {
      throw new Error('connect ECONNREFUSED mongodb://user:s3cret@host')
    })

    const response = await postJson('documentCreate', {})

    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { error: 'Internal Server Error' })
  })

  // Exports answer with a download instead of JSON
  it('returns a Response of the function as it is', async (t) => {
    stubDocumentCreate(t, async () => new Response('a,b\n1,2\n', { headers: { 'Content-Type': 'text/csv' } }))

    const response = await postJson('documentCreate', {})

    assert.equal(response.headers.get('content-type'), 'text/csv')
    assert.equal(await response.text(), 'a,b\n1,2\n')
  })
})
