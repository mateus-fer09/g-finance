import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { handleAI } from '../worker/ai.js'

test('chat autenticado consulta finanças e salva conversa usando Interactions', async () => {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8'))
  db.exec(readFileSync(new URL('../migrations/0002_ai_chat.sql', import.meta.url), 'utf8'))
  db.prepare('INSERT INTO "user" (id,name,email,createdAt,updatedAt) VALUES (?,?,?,?,?)').run('alice', 'Alice', 'alice@example.test', 0, 0)
  const adapter = { prepare(sql) { return { bind(...args) { const stmt = db.prepare(sql); return { first: async () => stmt.get(...args) ?? null, all: async () => ({ results: stmt.all(...args) }), run: async () => stmt.run(...args) } } } }, batch: async statements => Promise.all(statements.map(statement => statement.run())) }
  const env = { DB: adapter, AI_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'), GEMINI_MODEL: 'modelo-antigo' }
  const makeRequest = (path, method, body) => new Request('https://example.test' + path, { method, headers: { origin: 'https://example.test', 'content-type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) })
  const originalFetch = globalThis.fetch
  const requests = []
  globalThis.fetch = async (input, init) => {
    const body = init?.body ?? await input.clone().text()
    requests.push(JSON.parse(body))
    const steps = requests.length === 1
      ? [{ type: 'thought', signature: 'opaque' }, { type: 'function_call', id: 'call-1', name: 'consultar_financas', arguments: { tipo: 'gastos', inicio: '2026-03-01', fim: '2026-03-31' } }]
      : [{ type: 'model_output', content: [{ type: 'text', text: 'Você gastou R$ 12,00.' }] }]
    return new Response(JSON.stringify({ id: 'test', status: requests.length === 1 ? 'requires_action' : 'completed', steps }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  try {
    const saved = await handleAI(makeRequest('/api/ai/key', 'PUT', { key: 'fake-gemini-key-123456', billingConfirmed: true }), env, 'alice')
    assert.equal(saved.status, 200)
    db.prepare('INSERT INTO user_data (user_id,kind,data,revision) VALUES (?,?,?,?)').run('alice', 'finance', JSON.stringify({ entries: [{ type: 'expense', date: '2026-03-01', cents: 1200 }], cardPurchases: [], invoicePayments: [] }), 1)
    const created = await (await handleAI(makeRequest('/api/ai/conversations', 'POST'), env, 'alice')).json()
    const response = await handleAI(makeRequest(`/api/ai/conversations/${created.id}/messages`, 'POST', { message: 'Quanto gastei?', financeRevision: 1 }), env, 'alice')
    assert.equal(response.status, 200)
    assert.equal((await response.json()).answer, 'Você gastou R$ 12,00.')
    assert.match(response.headers.get('Server-Timing'), /gemini;dur=/)
    assert.equal(requests[0].model, 'gemini-3.8-flash')
    assert.equal(requests[1].input[1].signature, 'opaque')
    assert.equal(JSON.parse(requests[1].input[3].result[0].text).totalCentavos, 1200)
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ai_messages WHERE user_id=?').get('alice').n, 2)
  } finally { globalThis.fetch = originalFetch; db.close() }
})
