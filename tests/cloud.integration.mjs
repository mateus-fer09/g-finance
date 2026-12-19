// Run with a local Wrangler server and a freshly migrated local D1 database.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const base = process.env.TEST_BASE_URL || 'http://127.0.0.1:8787'
const password = 'uma-senha-de-teste-123'
const email = `${randomUUID()}@example.test`
async function request(path, { cookie, body, method = body ? 'POST' : 'GET' } = {}) {
  return fetch(base + path, { method, headers: { origin: base, ...(cookie ? { cookie } : {}), ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
}
async function signup(address) {
  const response = await request('/api/auth/sign-up/email', { body: { name: 'Teste', email: address, password } })
  assert.equal(response.status, 200, await response.clone().text())
  return response.headers.getSetCookie().map(c => c.split(';')[0]).join('; ')
}
const first = await signup(email)
const second = await signup(`${randomUUID()}@example.test`)
assert.equal((await request('/api/data?kind=finance')).status, 401)
const body = { revision: 0, data: { entries: [{ id: 'private' }] } }
assert.equal((await request('/api/data?kind=finance', { cookie: first, method: 'PUT', body })).status, 200)
assert.equal((await request('/api/data?kind=finance', { cookie: first, method: 'PUT', body })).status, 409)
const other = await (await request('/api/data?kind=finance', { cookie: second })).json()
assert.equal(other.data, null)
const mine = await (await request('/api/data?kind=finance', { cookie: first })).json()
assert.equal(mine.data.entries[0].id, 'private')
assert.equal((await request('/api/data?kind=finance', { cookie: first, method: 'PUT', body: { ...body, revision: mine.revision } })).status, 200)
assert.equal((await request('/api/auth/sign-out', { cookie: first, body: {} })).status, 200)
assert.equal((await request('/api/data?kind=finance', { cookie: first })).status, 401)
const login = await request('/api/auth/sign-in/email', { body: { email, password } })
assert.equal(login.status, 200, await login.clone().text())
const badLogin = await request('/api/auth/sign-in/email', { body: { email, password: 'senha-incorreta-123' } })
assert.notEqual(badLogin.status, 200)
const forged = await fetch(base + '/api/data?kind=finance', { method: 'PUT', headers: { origin: 'https://attacker.example', cookie: second, 'content-type': 'application/json' }, body: JSON.stringify(body) })
assert.equal(forged.status, 403)
console.log('Cadastro, login, saída, isolamento e conflitos verificados.')
