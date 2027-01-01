import assert from 'node:assert'
import { test } from 'node:test'
import { getTlsOptions } from '../../lib/tls.mjs'

const enabled = { ME_CONFIG_SITE_SSL_ENABLED: 'true' }

test('SSL is off unless enabled', () => {
  assert.deepStrictEqual(getTlsOptions({}), {})
  assert.deepStrictEqual(getTlsOptions({ ME_CONFIG_SITE_SSL_ENABLED: 'false' }), {})
})

test('refuses to start without the key and certificate', () => {
  assert.throws(() => getTlsOptions(enabled), /needs ME_CONFIG_SITE_SSL_KEY_PATH/)
})

test('refuses files which are not a key and a certificate', () => {
  const file = import.meta.filename
  assert.throws(() => getTlsOptions({ ...enabled, ME_CONFIG_SITE_SSL_KEY_PATH: file, ME_CONFIG_SITE_SSL_CRT_PATH: file }), /Invalid TLS/)
})