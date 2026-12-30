import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'

const ROOT = path.resolve(import.meta.dirname, '../..')

// Each of these ends before the command imports the server, so no build is needed
const run = (...args: string[]) => spawnSync(
  process.execPath,
  [path.join(ROOT, 'bin/mongo-solid.mjs'), ...args],
  { encoding: 'utf8' }
)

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
})
