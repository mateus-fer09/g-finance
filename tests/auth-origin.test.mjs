import test from 'node:test'
import assert from 'node:assert/strict'
import { allowedAppOrigin } from '../worker/index.js'

test('aceita localhost e 127.0.0.1 na mesma porta apenas em desenvolvimento HTTP', () => {
  assert.equal(allowedAppOrigin('http://localhost:8787/api/auth/get-session', 'http://127.0.0.1:8787'), true)
  assert.equal(allowedAppOrigin('http://127.0.0.1:8787/api/auth/get-session', 'http://localhost:8787'), true)
  assert.equal(allowedAppOrigin('http://localhost:8788/api/auth/get-session', 'http://127.0.0.1:8787'), false)
  assert.equal(allowedAppOrigin('http://example.test:8787/api/auth/get-session', 'http://127.0.0.1:8787'), false)
  assert.equal(allowedAppOrigin('http://localhost:8787/api/auth/get-session', 'https://example.test'), false)
  assert.equal(allowedAppOrigin('https://example.test/api/auth/get-session', 'https://example.test'), true)
})
