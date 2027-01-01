// An OpenID Connect provider on localhost, which signs in whoever asks: enough of one for
// `openid-client` to run the authorization code flow against it
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { createServer } from 'node:http'

export const CLIENT_ID = 'mongo-solid'
export const CLIENT_SECRET = 'client-s3cret'

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')

export async function startFakeIdp() {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
  // What was asked for, by the code given in exchange
  const codes = new Map<string, URLSearchParams>()
  // The requests of the client credentials grant
  const tokenRequests: Record<string, string>[] = []
  let issuer = ''

  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, issuer)
    const json = (body: object, status = 200) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(body))
    }

    if (url.pathname === '/.well-known/openid-configuration') {
      return json({
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        end_session_endpoint: `${issuer}/end-session`,
        jwks_uri: `${issuer}/jwks`,
        response_types_supported: ['code'],
        id_token_signing_alg_values_supported: ['RS256']
      })
    }

    if (url.pathname === '/jwks') return json({ keys: [publicKey.export({ format: 'jwk' })] })

    if (url.pathname === '/authorize') {
      const code = randomUUID()
      codes.set(code, url.searchParams)
      const callback = new URL(url.searchParams.get('redirect_uri')!)
      callback.search = new URLSearchParams({ code, state: url.searchParams.get('state')! }).toString()
      res.writeHead(302, { location: callback.href })
      return res.end()
    }

    if (url.pathname === '/token') {
      let body = ''
      for await (const chunk of req) body += chunk
      const form = new URLSearchParams(body)
      const request = codes.get(form.get('code')!)
      codes.delete(form.get('code')!)
      const credentials = Buffer.from(req.headers.authorization?.split(' ', 2)[1] ?? '', 'base64').toString()
      if (form.get('grant_type') === 'client_credentials') {
        if (decodeURIComponent(credentials) !== `${CLIENT_ID}:${CLIENT_SECRET}`) return json({ error: 'invalid_client' }, 401)
        tokenRequests.push(Object.fromEntries(form))
        return json({ access_token: `token-${tokenRequests.length}`, token_type: 'Bearer', expires_in: 300 })
      }
      const challenge = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url')
      if (
        !request
        || decodeURIComponent(credentials) !== `${CLIENT_ID}:${CLIENT_SECRET}`
        || challenge !== request.get('code_challenge')
        || form.get('redirect_uri') !== request.get('redirect_uri')
      ) return json({ error: 'invalid_grant' }, 400)

      const now = Math.floor(Date.now() / 1000)
      const claims = { iss: issuer, aud: CLIENT_ID, sub: 'alice', nonce: request.get('nonce'), iat: now, exp: now + 300 }
      const unsigned = `${encode({ alg: 'RS256' })}.${encode(claims)}`
      const idToken = `${unsigned}.${sign('sha256', Buffer.from(unsigned), privateKey).toString('base64url')}`
      return json({ access_token: randomUUID(), token_type: 'Bearer', id_token: idToken })
    }

    return json({ error: 'not_found' }, 404)
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  issuer = `http://127.0.0.1:${(server.address() as { port: number }).port}`

  return {
    issuer,
    tokenRequests,
    close: () => new Promise((resolve) => {
      server.close(resolve)
      server.closeAllConnections()
    })
  }
}
