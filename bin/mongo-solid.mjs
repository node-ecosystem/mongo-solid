#!/usr/bin/env node
import fs from 'node:fs'
import https from 'node:https'
import path from 'node:path'
import { createSecureContext } from 'node:tls'
import { parseArgs } from 'node:util'

import { serve } from '@hono/node-server'

import mongoSolid from '../lib/middleware.mjs'

const HELP = `Usage: mongo-solid [options]

Options:
  -U, --url <url>    MongoDB connection string, instead of ME_CONFIG_MONGODB_URL
  -a, --admin        list every database and show statistics
  -p, --port <port>  port to listen on, instead of PORT (default: 3000)
  -V, --version      print the version
  -h, --help         print this help

Everything else, HTTPS included, is set with environment variables:
https://github.com/node-ecosystem/mongo-solid/blob/master/docs/CONFIGURATION.md`

// The command runs from any directory: nothing may be resolved from the current one
const root = path.resolve(import.meta.dirname, '..')

function fail(message) {
  console.error(message)
  process.exit(1)
}

function getOptions() {
  try {
    return parseArgs({
      options: {
        url: { type: 'string', short: 'U' },
        admin: { type: 'boolean', short: 'a' },
        port: { type: 'string', short: 'p' },
        version: { type: 'boolean', short: 'V' },
        help: { type: 'boolean', short: 'h' }
      }
    }).values
  } catch (error) {
    fail(`${error.message}\nRun "mongo-solid --help" for the options.`)
  }
}

// HTTPS with the files of ME_CONFIG_SITE_SSL_*, as in mongo-express. Once asked for, it is never
// replaced by plain HTTP: whatever is wrong stops the command
function getTlsOptions() {
  if (process.env.ME_CONFIG_SITE_SSL_ENABLED?.toLowerCase() !== 'true') return

  const read = (name) => {
    const file = process.env[name]
    if (!file) fail(`ME_CONFIG_SITE_SSL_ENABLED is true: set ${name} too.`)
    try {
      return fs.readFileSync(file)
    } catch (error) {
      fail(`Cannot read ${name}: ${error.message}`)
    }
  }
  const tls = { cert: read('ME_CONFIG_SITE_SSL_CRT_PATH'), key: read('ME_CONFIG_SITE_SSL_KEY_PATH') }

  // Finds now what the server would only find once MongoDB and the providers are set up
  try {
    createSecureContext(tls)
  } catch (error) {
    fail(`Invalid TLS certificate or key: ${error.message}`)
  }
  return tls
}

const options = getOptions()

if (options.help) {
  console.log(HELP)
  process.exit()
}

if (options.version) {
  console.log(JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version)
  process.exit()
}

const requestedPort = options.port || process.env.PORT || 3000
const port = Number(requestedPort)
if (!Number.isInteger(port) || port < 0 || port > 65535) fail(`Invalid port: ${requestedPort}`)

const tls = getTlsOptions()

// The server reads its configuration from the environment once, when it is imported:
// the options have to be there before
process.env.NODE_ENV ??= 'production'
if (options.url) process.env.ME_CONFIG_MONGODB_URL = options.url
if (options.admin) process.env.ME_CONFIG_MONGODB_ENABLE_ADMIN = 'true'

const { fetch } = await mongoSolid().catch((error) => {
  fail(error.code === 'ERR_MONGO_SOLID_CONFIG' ? error.message : error)
})

serve({
  fetch,
  port,
  ...(tls && { createServer: https.createServer, serverOptions: tls })
}, (info) => {
  console.log(`🚀 Server is running at ${tls ? 'https' : 'http'}://localhost:${info.port}${process.env.ME_CONFIG_SITE_BASEURL}`)
}).on('error', (error) => {
  fail(error.code === 'EADDRINUSE' ? `Port ${port} is already in use: choose another one with --port.` : error)
})
