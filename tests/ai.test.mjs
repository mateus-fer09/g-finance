import test from 'node:test'
import assert from 'node:assert/strict'
import { handleAI, queryFinance } from '../worker/ai.js'

test('calcula gastos pela data da compra e exclui pagamentos de fatura', () => {
  const data = { entries: [{ id: 'e1', type: 'expense', date: '2026-03-10', cents: 1200 }, { id: 'e2', type: 'expense', date: '2026-03-11', cents: 7000, invoiceId: 'i1' }, { id: 'e3', type: 'income', date: '2026-03-12', cents: 50000 }], cardPurchases: [{ id: 'p1', date: '2026-03-01', cents: 5000 }, { id: 'p2', date: '2026-04-01', cents: 8000 }], invoicePayments: [{ id: 'i1', entryId: 'e2' }] }
  const result = queryFinance(data, { tipo: 'gastos', inicio: '2026-03-01', fim: '2026-03-31' })
  assert.equal(result.totalCentavos, 6200)
  assert.equal(result.quantidade, 2)
})

test('consultas com tipo ou período inválido não retornam registros', () => {
  assert.ok(queryFinance({}, { tipo: 'unknown' }).erro)
  assert.ok(queryFinance({}, { tipo: 'gastos', inicio: '2026-04-01', fim: '2026-03-01' }).erro)
})

test('chaves criptografadas e conversas são isoladas por conta', async () => {
  const credentials = new Map(), conversations = new Map()
  const env = { AI_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), DB: { prepare(sql) { return { bind(...v) { return {
    async first() {
      if (sql.startsWith('SELECT user_id FROM ai_credentials')) return credentials.has(v[0]) ? { user_id: v[0] } : null
      if (sql.startsWith('SELECT COUNT(*) AS n FROM ai_conversations')) return { n: [...conversations.values()].filter(x => x.userId === v[0]).length }
      if (sql.startsWith('SELECT id FROM ai_conversations')) return conversations.get(v[0])?.userId === v[1] ? { id: v[0] } : null
      throw new Error(sql)
    },
    async run() {
      if (sql.startsWith('INSERT INTO ai_credentials')) credentials.set(v[0], { ciphertext: v[1], iv: v[2] })
      else if (sql.startsWith('INSERT INTO ai_conversations')) conversations.set(v[0], { userId: v[1] })
      else throw new Error(sql)
    },
  } } } } } }
  const request = (path, method = 'GET', body) => new Request(`https://example.test${path}`, { method, headers: { origin: 'https://example.test', ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const secret = 'chave-de-teste-123456'
  assert.equal((await handleAI(request('/api/ai/key', 'PUT', { key: secret, billingConfirmed: true }), env, 'alice')).status, 200)
  assert.notEqual(credentials.get('alice').ciphertext, secret)
  assert.equal((await (await handleAI(request('/api/ai/key'), env, 'bob')).json()).configured, false)
  const created = await (await handleAI(request('/api/ai/conversations', 'POST'), env, 'alice')).json()
  assert.equal((await handleAI(request(`/api/ai/conversations/${created.id}/messages`), env, 'bob')).status, 404)
})
