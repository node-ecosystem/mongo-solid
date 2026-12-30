#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'

import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono/quick'

const HELP = `Usage: mongo-solid [options]

Options:
  -U, --url <url>    MongoDB connection string, instead of ME_CONFIG_MONGODB_URL
  -a, --admin        list every database and show statistics
  -p, --port <port>  port to listen on, instead of PORT (default: 3000)
  -V, --version      print the version
  -h, --help         print this help

Everything else is set with environment variables:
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

// The server reads its configuration from the environment once, when it is imported:
// the options have to be there before
process.env.NODE_ENV ??= 'production'
if (options.url) process.env.ME_CONFIG_MONGODB_URL = options.url
if (options.admin) process.env.ME_CONFIG_MONGODB_ENABLE_ADMIN = 'true'

const { default: vikeApp, hasConnectionString } = await import('../dist/server/index.mjs')

if (!hasConnectionString) {
  fail('No MongoDB connection string configured: pass --url <url> or set ME_CONFIG_MONGODB_URL.')
}

const app = new Hono()

if (process.env.ENTRY_NODE === 'true') {
  app.use((await import('hono/compress')).compress())
}

app.use('*', serveStatic({ root: path.join(root, 'dist', 'client') }))

app.route('/', vikeApp)

serve({
  fetch: app.fetch,
  port
}, (info) => {
  console.log(`🚀 Server is running at http://localhost:${info.port}`)
}).on('error', (error) => {
  fail(error.code === 'EADDRINUSE' ? `Port ${port} is already in use: choose another one with --port.` : error)
})
