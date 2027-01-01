import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, it } from 'node:test'

const ROOT = path.resolve(import.meta.dirname, '../..')

// Each of these ends before the command imports the server, so no build is needed
const runWith = (env: NodeJS.ProcessEnv, ...args: string[]) => spawnSync(
  process.execPath,
  [path.join(ROOT, 'bin/mongo-solid.mjs'), ...args],
  { encoding: 'utf8', env: { ...process.env, ...env } }
)
const run = (...args: string[]) => runWith({}, ...args)

describe('mongo-solid command', () => {
  it('prints the version of the package', () => {
    const { version } = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'))

    const { status, stdout } = run('--version')

    assert.equal(status, 0)
    assert.equal(stdout.trim(), version)
  })

  it('refuses an option it does not know', () => {
    const { status, stderr } = run('--url', 'mongodb://localhost/db', '--pasword', 'secret')

    assert.equal(status, 1)
    assert.match(stderr, /--pasword/)
    assert.match(stderr, /--help/)
  })

  it('refuses a port that is not one, instead of listening somewhere else', () => {
    for (const port of ['abc', '80.5', '-1', '65536']) {
      const { status, stderr } = run('--url', 'mongodb://localhost/db', `--port=${port}`)

      assert.equal(status, 1, port)
      assert.match(stderr, /Invalid port/, port)
    }
  })

  // Falling back to HTTP would send in clear what was meant to be encrypted
  it('refuses to start when HTTPS is asked for and cannot be served', (t) => {
    const directory = mkdtempSync(path.join(tmpdir(), 'mongo-solid-'))
    t.after(() => rmSync(directory, { recursive: true, force: true }))
    const notPem = path.join(directory, 'not.pem')
    writeFileSync(notPem, 'not a certificate')
    const missing = path.join(directory, 'missing.pem')

    for (const [crt, key, message] of [
      ['', '', /set ME_CONFIG_SITE_SSL_CRT_PATH/],
      [notPem, '', /set ME_CONFIG_SITE_SSL_KEY_PATH/],
      [missing, notPem, /Cannot read ME_CONFIG_SITE_SSL_CRT_PATH/],
      [notPem, missing, /Cannot read ME_CONFIG_SITE_SSL_KEY_PATH/],
      [notPem, notPem, /Invalid TLS certificate or key/]
    ] as const) {
      const { status, stderr } = runWith({
        ME_CONFIG_SITE_SSL_ENABLED: 'TRUE',
        ME_CONFIG_SITE_SSL_CRT_PATH: crt,
        ME_CONFIG_SITE_SSL_KEY_PATH: key
      }, '--url', 'mongodb://localhost/db')

      assert.equal(status, 1, String(message))
      assert.match(stderr, message)
    }
  })
})
