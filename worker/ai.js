import { generateGeminiAnswer } from './gemini.js'

const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } })
const enc = new TextEncoder()
const to64 = bytes => btoa(String.fromCharCode(...bytes))
const from64 = value => Uint8Array.from(atob(value), c => c.charCodeAt(0))
async function keyFor(env) {
  if (!env.AI_ENCRYPTION_KEY) throw new Error('missing_secret')
  const raw = from64(env.AI_ENCRYPTION_KEY)
  if (raw.length !== 32) throw new Error('missing_secret')
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
async function encrypt(value, userId, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const result = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(userId) }, await keyFor(env), enc.encode(value))
  return { iv: to64(iv), ciphertext: to64(new Uint8Array(result)) }
}
async function decrypt(row, userId, env) {
  const result = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: from64(row.iv), additionalData: enc.encode(userId) }, await keyFor(env), from64(row.ciphertext))
  return new TextDecoder().decode(result)
}
const arrays = ['entries', 'bills', 'transfers', 'cards', 'cardPurchases', 'invoicePayments', 'goals', 'goalTransfers']
export function queryFinance(data, args) {
  const { tipo, inicio, fim } = args || {}
  if (!arrays.includes(tipo) && tipo !== 'gastos') return { erro: 'Tipo de consulta inválido.' }
  const dated = !['cards', 'goals', 'bills'].includes(tipo)
  if (dated && (!/^\d{4}-\d{2}-\d{2}$/.test(inicio || '') || !/^\d{4}-\d{2}-\d{2}$/.test(fim || '') || inicio > fim)) return { erro: 'Informe datas inicial e final válidas no formato AAAA-MM-DD.' }
  if (tipo === 'gastos') {
    const invoiceIds = new Set((data.invoicePayments || []).map(x => x.entryId))
    const inRange = x => typeof x.date === 'string' && x.date >= inicio && x.date <= fim
    const entries = (data.entries || []).filter(x => x.type === 'expense' && inRange(x) && !x.invoiceId && !invoiceIds.has(x.id))
    const purchases = (data.cardPurchases || []).filter(inRange)
    if (entries.length + purchases.length > 300) return { erro: 'Período com muitos registros. Solicite um período menor.' }
    const sum = xs => xs.reduce((s,x) => s + (Number.isSafeInteger(x.cents) ? x.cents : 0),0)
    return { inicio, fim, totalCentavos: sum(entries) + sum(purchases), despesasCentavos: sum(entries), comprasCartaoCentavos: sum(purchases), quantidade: entries.length + purchases.length, criterio: 'Data da compra ou despesa; pagamentos de fatura e transferências excluídos.', ...(args.detalhes === true ? { registros: [...entries,...purchases] } : {}) }
  }
  const items = (Array.isArray(data[tipo]) ? data[tipo] : []).filter(x => !dated || (typeof x.date === 'string' && x.date >= inicio && x.date <= fim))
  if (items.length > 300) return { erro: 'Período com muitos registros. Solicite um período menor.' }
  if (tipo === 'entries') {
    const invoiceIds = new Set((data.invoicePayments || []).map(x => x.entryId))
    const expenses = items.filter(x => x.type === 'expense' && !x.invoiceId && !invoiceIds.has(x.id))
    return { registros: items, despesasSemFaturasCentavos: expenses.reduce((s, x) => s + (Number.isSafeInteger(x.cents) ? x.cents : 0), 0), receitasCentavos: items.filter(x => x.type === 'income').reduce((s, x) => s + (Number.isSafeInteger(x.cents) ? x.cents : 0), 0), observacao: 'O total de despesas exclui pagamentos de fatura. Some compras de cartão no mesmo período para calcular gastos por data da compra.' }
  }
  return { registros: items, totalCentavos: items.reduce((s, x) => s + (Number.isSafeInteger(x.cents) ? x.cents : 0), 0) }
}
export async function handleAI(request, env, userId, authDuration) {
  const url = new URL(request.url), path = url.pathname, method = request.method
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(method)) return json({ error: 'Método não permitido.' }, 405)
  if (method !== 'GET' && request.headers.get('Origin') !== url.origin) return json({ error: 'Origem inválida.' }, 403)
  let timing
  function measured(data, status = 200) {
    if (!timing) return json(data, status)
    const { started, phases, metrics, traceId } = timing
    phases.total = performance.now() - started
    const entries = Object.entries(phases).map(([name, ms]) => `${name};dur=${ms.toFixed(1)}`)
    for (const [i, round] of metrics.rounds.entries()) {
      entries.push(`round_${i + 1};dur=${round.ms};desc="${round.endpoint}"`)
    }
    console.info({ event: 'ai_chat_timing', traceId, status, phases, ...metrics })
    return json(data, status, { 'Server-Timing': entries.join(', '), 'X-AI-Trace-Id': traceId })
  }
  try {
    if (path === '/api/ai/key') {
      if (method === 'GET') return json({ configured: !!(await env.DB.prepare('SELECT user_id FROM ai_credentials WHERE user_id = ?').bind(userId).first()) })
      if (method === 'DELETE') { await env.DB.prepare('DELETE FROM ai_credentials WHERE user_id = ?').bind(userId).run(); return json({ ok: true }) }
      if (method !== 'PUT') return json({ error: 'Método não permitido.' }, 405)
      const body = await readBody(request)
      if (!body || typeof body.key !== 'string' || body.key.length < 10 || body.key.length > 256 || body.billingConfirmed !== true) return json({ error: 'Informe uma chave válida e confirme o faturamento ativo.' }, 400)
      const value = await encrypt(body.key.trim(), userId, env)
      await env.DB.prepare('INSERT INTO ai_credentials (user_id,ciphertext,iv,updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET ciphertext=excluded.ciphertext,iv=excluded.iv,updated_at=excluded.updated_at').bind(userId, value.ciphertext, value.iv, Date.now()).run()
      return json({ configured: true })
    }
    if (path === '/api/ai/conversations' && method === 'GET') {
      const rows = await env.DB.prepare('SELECT id,title,updated_at FROM ai_conversations WHERE user_id=? ORDER BY updated_at DESC LIMIT 100').bind(userId).all()
      return json({ conversations: rows.results })
    }
    if (path === '/api/ai/conversations' && method === 'POST') {
      const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM ai_conversations WHERE user_id=?').bind(userId).first()
      if (count.n >= 100) return json({ error: 'Limite de 100 conversas atingido. Exclua uma conversa para continuar.' }, 429)
      const id = crypto.randomUUID(), now = Date.now()
      await env.DB.prepare('INSERT INTO ai_conversations (id,user_id,title,created_at,updated_at) VALUES (?,?,?,?,?)').bind(id,userId,'Nova conversa',now,now).run()
      return json({ id })
    }
    const match = path.match(/^\/api\/ai\/conversations\/([0-9a-f-]{36})(?:\/(messages))?$/i)
    if (!match) return json({ error: 'Não encontrado.' }, 404)
    const id = match[1]
    if (!(match[2] && method === 'POST') && !await env.DB.prepare('SELECT id FROM ai_conversations WHERE id=? AND user_id=?').bind(id,userId).first()) return json({ error: 'Conversa não encontrada.' }, 404)
    if (!match[2] && method === 'DELETE') { await env.DB.batch([env.DB.prepare('DELETE FROM ai_messages WHERE conversation_id=? AND user_id=?').bind(id,userId),env.DB.prepare('DELETE FROM ai_conversations WHERE id=? AND user_id=?').bind(id,userId)]); return json({ ok: true }) }
    if (match[2] && method === 'GET') { const rows = await env.DB.prepare('SELECT id,role,content,created_at FROM ai_messages WHERE conversation_id=? AND user_id=? ORDER BY created_at,id LIMIT 500').bind(id,userId).all(); return json({ messages: rows.results }) }
    if (match[2] && method === 'POST') {
      const requestStarted = performance.now()
      const phases = authDuration === undefined ? {} : { auth: authDuration }
      const metrics = { attempts: [], rounds: [], financialQueries: 0 }
      timing = { started: requestStarted, phases, metrics, traceId: crypto.randomUUID() }
      const body = await readBody(request)
      if (!body || typeof body.message !== 'string' || !body.message.trim() || body.message.length > 4000) return json({ error: 'Digite uma mensagem de até 4.000 caracteres.' }, 400)
      const dbStarted = performance.now()
      const [conversation, cred, messageCount, row, previous] = await Promise.all([
        env.DB.prepare('SELECT id FROM ai_conversations WHERE id=? AND user_id=?').bind(id,userId).first(),
        env.DB.prepare('SELECT ciphertext,iv FROM ai_credentials WHERE user_id=?').bind(userId).first(),
        env.DB.prepare('SELECT COUNT(*) AS n FROM ai_messages WHERE user_id=? AND conversation_id=?').bind(userId,id).first(),
        env.DB.prepare("SELECT data,revision FROM user_data WHERE user_id=? AND kind='finance'").bind(userId).first(),
        env.DB.prepare('SELECT role,content FROM ai_messages WHERE conversation_id=? AND user_id=? ORDER BY created_at DESC,id DESC LIMIT 12').bind(id,userId).all(),
      ])
      phases.db = performance.now() - dbStarted
      if (!conversation) return json({ error: 'Conversa não encontrada.' }, 404)
      if (!cred) return json({ error: 'Configure sua chave Gemini nas configurações.' }, 400)
      if (messageCount.n >= 500) return json({ error: 'Esta conversa atingiu o limite de mensagens. Inicie uma nova conversa.' }, 400)
      const now = Date.now()
      const quotaStarted = performance.now()
      const quota = await env.DB.prepare('INSERT INTO ai_rate_limit (user_id,window_start,count) VALUES (?,?,1) ON CONFLICT(user_id) DO UPDATE SET count=CASE WHEN window_start<=? THEN 1 ELSE count+1 END, window_start=CASE WHEN window_start<=? THEN excluded.window_start ELSE window_start END RETURNING count').bind(userId,now,now-60000,now-60000).first()
      phases.quota = performance.now() - quotaStarted
      if (quota.count > 10) return json({ error: 'Muitas mensagens. Aguarde um minuto.' }, 429)
      if (!Number.isSafeInteger(body.financeRevision) || body.financeRevision !== (row?.revision ?? 0)) return json({ error: 'Os dados financeiros mudaram. Recarregue a página antes de consultar.' }, 409)
      const history = previous.results.reverse().concat({ role: 'user', content: body.message.trim() })
      let apiKey
      try { apiKey = await decrypt(cred,userId,env) } catch (error) { if (error?.message === 'missing_secret') throw error; throw new Error('key_decryption_failed') }
      const finance = row ? JSON.parse(row.data) : {}
      const geminiStarted = performance.now()
      phases.finance = 0
      let answer
      try {
        answer = await generateGeminiAnswer({ apiKey, history, metrics, query: args => {
          const started = performance.now()
          try { return queryFinance(finance, args) } finally {
            phases.finance += performance.now() - started
            metrics.financialQueries++
          }
        } })
      } finally {
        phases.gemini = performance.now() - geminiStarted
      }
      if (!answer) throw new Error('empty')
      const saveStarted = performance.now()
      await env.DB.batch([env.DB.prepare('INSERT INTO ai_messages VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,userId,'user',body.message.trim(),now),env.DB.prepare('INSERT INTO ai_messages VALUES (?,?,?,?,?,?)').bind(crypto.randomUUID(),id,userId,'model',answer,now+1),env.DB.prepare("UPDATE ai_conversations SET title=CASE WHEN title='Nova conversa' THEN ? ELSE title END, updated_at=? WHERE id=? AND user_id=?").bind(body.message.trim().slice(0,60),now+1,id,userId)])
      phases.save = performance.now() - saveStarted
      return measured({ answer })
    }
    return json({ error: 'Método não permitido.' }, 405)
  } catch (error) {
    if (error?.message === 'gemini_timeout') return measured({ error: 'O Gemini demorou para responder. Tente enviar a pergunta novamente.', code: 'GEMINI_TIMEOUT' }, 504)
    if (error?.message === 'missing_secret') return measured({ error: 'O servidor ainda não configurou a proteção das chaves de IA.' }, 503)
    if (error?.message === 'key_decryption_failed') return measured({ error: 'Não foi possível acessar a chave Gemini salva. Verifique o segredo de criptografia do servidor ou cadastre a chave novamente.' }, 503)
    if (error?.status === 429) return measured({ error: 'O Gemini atingiu o limite de uso. Verifique a cota do seu projeto ou tente novamente mais tarde.' }, 429)
    if (error?.status === 401 || error?.status === 403) return measured({ error: 'O Gemini recusou o acesso. Verifique a chave, as restrições de API e o faturamento do projeto.' }, 502)
    if (error?.status === 404) return measured({ error: 'O modelo gemini-3.8-flash não está disponível para esta chave ou projeto. Verifique o acesso no Google AI Studio.' }, 502)
    if (error?.status === 400) return measured({ error: 'O Gemini não aceitou a solicitação. Confira a configuração da chave e tente novamente.' }, 502)
    if (Number.isInteger(error?.status) && error.status >= 500 && error.status <= 599) return measured({ error: `O Gemini retornou o código ${error.status}. O serviço pode estar temporariamente indisponível; tente novamente em alguns instantes.`, code: 'GEMINI_UPSTREAM_ERROR', upstreamStatus: error.status }, 502)
    if (typeof error?.message === 'string' && error.message.startsWith('gemini_')) return measured({ error: 'O Gemini não concluiu uma resposta válida. Tente novamente.' }, 502)
    return measured({ error: 'Não foi possível concluir a solicitação. Tente novamente.' }, 500)
  }
}
async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null
  const text = await request.text()
  if (text.length > 8192) return null
  try { return JSON.parse(text) } catch { return null }
}
