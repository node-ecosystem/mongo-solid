import type { createServer } from 'node:https'

export function getTlsOptions(env?: Record<string, string | undefined>): {
  createServer?: typeof createServer
  serverOptions?: { key: Buffer, cert: Buffer }
}