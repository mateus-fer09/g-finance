import test from 'node:test'
import assert from 'node:assert/strict'
import { generateGeminiAnswer, GEMINI_MODEL } from '../worker/gemini.js'
import { queryFinance } from '../worker/ai.js'

test('usa gemini-3.8-flash e responde sem armazenamento de interações no Google', async () => {
  let request
  const client = { interactions: { create: async params => { request = structuredClone(params); return { steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Olá!' }] }] } } } }
  const result = await generateGeminiAnswer({ apiKey: 'test', history: [{ role: 'user', content: 'Olá' }], query: () => ({}), client })
  assert.equal(result, 'Olá!')
  assert.equal(GEMINI_MODEL, 'gemini-3.8-flash')
  assert.equal(request.model, 'gemini-3.8-flash')
  assert.equal(request.store, false)
  assert.equal(request.input[0].type, 'user_input')
  assert.equal(request.tools[0].type, 'function')
})

test('mantém as assinaturas e devolve o resultado para cada chamada financeira', async () => {
  const requests = []
  const thought = { type: 'thought', signature: 'assinatura-opaca' }
  const call = { type: 'function_call', id: 'call-1', name: 'consultar_financas', arguments: { tipo: 'gastos', inicio: '2026-03-01', fim: '2026-03-31' } }
  const client = { interactions: { create: async params => {
    requests.push(structuredClone(params))
    return requests.length === 1 ? { steps: [thought, call] } : { steps: [{ type: 'model_output', content: [{ type: 'text', text: 'Você gastou R$ 12,00.' }] }] }
  } } }
  const data = { entries: [{ type: 'expense', date: '2026-03-10', cents: 1200 }], cardPurchases: [], invoicePayments: [] }
  const answer = await generateGeminiAnswer({ apiKey: 'test', history: [{ role: 'user', content: 'Qual o gasto de março?' }], query: args => queryFinance(data, args), client })
  assert.equal(answer, 'Você gastou R$ 12,00.')
  assert.deepEqual(requests[1].input[1], thought)
  assert.deepEqual(requests[1].input[2], call)
  const result = requests[1].input[3]
  assert.equal(result.call_id, 'call-1')
  assert.equal(JSON.parse(result.result[0].text).totalCentavos, 1200)
  assert.equal(requests[1].store, false)
})

test('rejeita resposta vazia e chamadas inválidas sem expor dados', async () => {
  const empty = { interactions: { create: async () => ({ steps: [] }) } }
  await assert.rejects(generateGeminiAnswer({ apiKey: 'test', history: [], query: () => ({}), client: empty }), /gemini_empty/)
  const invalid = { interactions: { create: async () => ({ steps: [{ type: 'function_call', name: 'consultar_financas' }] }) } }
  await assert.rejects(generateGeminiAnswer({ apiKey: 'test', history: [], query: () => ({}), client: invalid }), /gemini_invalid_call/)
})

test('SDK envia ao endpoint Interactions as etapas e os resultados das funções', async () => {
  const originalFetch = globalThis.fetch
  const requests = []
  globalThis.fetch = async (input, init) => {
    const body = init?.body ?? await input.clone().text()
    requests.push(JSON.parse(body))
    const steps = requests.length === 1
      ? [{ type: 'thought', signature: 'opaque-signature' }, { type: 'function_call', id: 'call-1', name: 'consultar_financas', arguments: { tipo: 'gastos', inicio: '2026-03-01', fim: '2026-03-31' } }]
      : [{ type: 'model_output', content: [{ type: 'text', text: 'Total: R$ 12,00.' }] }]
    return new Response(JSON.stringify({ id: 'test-interaction', status: requests.length === 1 ? 'requires_action' : 'completed', steps }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  try {
    const answer = await generateGeminiAnswer({ apiKey: 'fake-key', history: [{ role: 'user', content: 'Quanto gastei?' }], query: () => ({ totalCentavos: 1200 }) })
    assert.equal(answer, 'Total: R$ 12,00.')
    assert.equal(requests.length, 2)
    assert.equal(requests[0].model, 'gemini-3.8-flash')
    assert.equal(requests[0].store, false)
    assert.equal(requests[1].input[1].signature, 'opaque-signature')
    assert.equal(requests[1].input[3].call_id, 'call-1')
    assert.equal(JSON.parse(requests[1].input[3].result[0].text).totalCentavos, 1200)
  } finally { globalThis.fetch = originalFetch }
})

test('falha temporária em Interactions usa generateContent com o mesmo modelo', async () => {
  const requests = []
  const signedCall = { functionCall: { name: 'consultar_financas', args: { tipo: 'gastos', inicio: '2026-03-01', fim: '2026-03-31' } }, thoughtSignature: 'assinatura-opaca' }
  const client = {
    interactions: { create: async () => { throw Object.assign(new Error('indisponível'), { status: 503 }) } },
    models: { generateContent: async params => {
      requests.push(structuredClone(params))
      return requests.length === 1
        ? { candidates: [{ content: { role: 'model', parts: [signedCall] } }] }
        : { candidates: [{ content: { role: 'model', parts: [{ text: 'Você gastou R$ 12,00.' }] } }] }
    } },
  }
  const answer = await generateGeminiAnswer({ apiKey: 'test', history: [{ role: 'user', content: 'Quanto gastei?' }], query: () => ({ totalCentavos: 1200 }), client })
  assert.equal(answer, 'Você gastou R$ 12,00.')
  assert.equal(requests[0].model, 'gemini-3.8-flash')
  assert.deepEqual(requests[1].contents[1].parts[0], signedCall)
  assert.equal(requests[1].contents[2].parts[0].functionResponse.response.totalCentavos, 1200)
})

test('falhas de acesso não acionam uma segunda API', async () => {
  let fallbackCalled = false
  const client = {
    interactions: { create: async () => { throw Object.assign(new Error('acesso negado'), { status: 403 }) } },
    models: { generateContent: async () => { fallbackCalled = true } },
  }
  await assert.rejects(generateGeminiAnswer({ apiKey: 'test', history: [], query: () => ({}), client }), error => error.status === 403)
  assert.equal(fallbackCalled, false)
})

test('preserva o código do erro quando os dois endpoints estão indisponíveis', async () => {
  const client = {
    interactions: { create: async () => { throw Object.assign(new Error('indisponível'), { status: 503 }) } },
    models: { generateContent: async () => { throw Object.assign(new Error('indisponível'), { status: 502 }) } },
  }
  await assert.rejects(generateGeminiAnswer({ apiKey: 'test', history: [], query: () => ({}), client }), error => error.status === 502)
})

test('prazo total cancela o fetch em andamento sem acionar nova tentativa', async () => {
  const originalFetch = globalThis.fetch
  const metrics = { rounds: [], attempts: [] }
  let cancelled = false
  globalThis.fetch = async (_input, { signal }) => new Promise((_, reject) => {
    signal.addEventListener('abort', () => {
      cancelled = true
      reject(signal.reason)
    }, { once: true })
  })
  try {
    await assert.rejects(generateGeminiAnswer({ apiKey: 'fake-key', history: [], query: () => ({}), metrics, timeoutMs: 80 }), /gemini_timeout/)
    assert.equal(cancelled, true)
    assert.equal(metrics.attempts.length, 1)
    assert.deepEqual(metrics.rounds.map(round => round.endpoint), ['interactions'])
  } finally { globalThis.fetch = originalFetch }
})
