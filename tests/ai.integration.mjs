// Run against a locally migrated Wrangler instance with a test AI_ENCRYPTION_KEY.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8787'
async function request(path, { cookie, method = 'GET', body, origin = base } = {}) {
  return fetch(base + path, { method, headers: { origin, ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
}
async function signup() {
  const response = await request('/api/auth/sign-up/email', { method: 'POST', body: { name: 'Teste', email: `${randomUUID()}@example.test`, password: 'uma-senha-de-teste-123' } })
  assert.equal(response.status, 200, await response.clone().text())
  return response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
}
const alice = await signup(), bob = await signup()
assert.equal((await request('/api/ai/key')).status, 401)
assert.equal((await request('/api/ai/key', { cookie: alice, method: 'PUT', body: { key: 'chave-falsa-de-teste', billingConfirmed: false } })).status, 400)
assert.equal((await request('/api/ai/key', { cookie: alice, method: 'PUT', body: { key: 'chave-falsa-de-teste', billingConfirmed: true } })).status, 200)
assert.deepEqual(await (await request('/api/ai/key', { cookie: alice })).json(), { configured: true })
assert.deepEqual(await (await request('/api/ai/key', { cookie: bob })).json(), { configured: false })
const created = await (await request('/api/ai/conversations', { cookie: alice, method: 'POST' })).json()
assert.equal((await request(`/api/ai/conversations/${created.id}/messages`, { cookie: bob })).status, 404)
assert.equal((await request(`/api/ai/conversations/${created.id}`, { cookie: bob, method: 'DELETE' })).status, 404)
assert.equal((await request(`/api/ai/conversations/${created.id}/messages`, { cookie: alice, method: 'POST', body: { message: 'Quanto gastei?', financeRevision: 1 } })).status, 409)
assert.equal((await request('/api/ai/key', { cookie: alice, method: 'DELETE', origin: 'https://attacker.example' })).status, 403)
assert.equal((await request('/api/ai/key', { cookie: alice, method: 'DELETE' })).status, 200)
assert.deepEqual(await (await request('/api/ai/key', { cookie: alice })).json(), { configured: false })
console.log('Chaves, isolamento entre contas, origem e revisão financeira verificados no D1 local.')
