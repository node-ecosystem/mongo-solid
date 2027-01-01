import fs from 'node:fs'
import https from 'node:https'
import tls from 'node:tls'

/** HTTPS options for serve() of @hono/node-server, empty when SSL is off.
 *  Throws rather than letting the server fall back to plain HTTP. */
export function getTlsOptions(env = process.env) {
  if (env.ME_CONFIG_SITE_SSL_ENABLED?.toLowerCase() !== 'true') return {}

  const read = (name) => {
    const file = env[name]
    if (!file) throw new Error(`ME_CONFIG_SITE_SSL_ENABLED needs ${name}.`)
    try {
      return fs.readFileSync(file)
    } catch (error) {
      throw new Error(`Cannot read ${name}: ${error.message}`, { cause: error })
    }
  }

  const serverOptions = {
    key: read('ME_CONFIG_SITE_SSL_KEY_PATH'),
    cert: read('ME_CONFIG_SITE_SSL_CRT_PATH')
  }

  try {
    tls.createSecureContext(serverOptions)
  } catch (error) {
    throw new Error(`Invalid TLS certificate or key: ${error.message}`, { cause: error })
  }

  return { createServer: https.createServer, serverOptions }
}