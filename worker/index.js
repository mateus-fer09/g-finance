import { betterAuth } from 'better-auth'
import { handleAI } from './ai.js'

export function allowedAppOrigin(requestUrl, appUrl) {
  const actual = new URL(requestUrl)
  const configured = new URL(appUrl)
  if (actual.origin === configured.origin) return true
  const localHosts = new Set(['localhost', '127.0.0.1'])
  return actual.protocol === 'http:' && configured.protocol === 'http:' &&
    localHosts.has(actual.hostname) && localHosts.has(configured.hostname) && actual.port === configured.port
}

function makeAuth(env, origin) {
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: origin,
    emailAndPassword: { enabled: true, minPasswordLength: 12, maxPasswordLength: 128 },
    advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] }, useSecureCookies: origin.startsWith('https:') },
    rateLimit: { enabled: true, storage: 'database', window: 60, max: 20, customRules: { '/sign-in/email': { window: 60, max: 5 }, '/sign-up/email': { window: 3600, max: 5 } } },
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request)
    if (!env.BETTER_AUTH_SECRET || !env.APP_URL) return Response.json({ error: 'Servidor não configurado' }, { status: 503 })
    if (!allowedAppOrigin(url.href, env.APP_URL)) return Response.json({ error: 'Domínio inválido' }, { status: 403 })
    const auth = makeAuth(env, url.origin)
    if (url.pathname.startsWith('/api/auth/')) return auth.handler(request)
    const authStarted = performance.now()
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session) return Response.json({ error: 'Sessão necessária' }, { status: 401 })
    if (url.pathname.startsWith('/api/ai/')) return handleAI(request, env, session.user.id, performance.now() - authStarted)
    if (url.pathname !== '/api/data') return new Response('Não encontrado', { status: 404 })
    const kind = url.searchParams.get('kind')
    if (!['finance', 'distributions'].includes(kind)) return new Response('Tipo inválido', { status: 400 })
    if (request.method === 'GET') {
      const row = await env.DB.prepare('SELECT data, revision FROM user_data WHERE user_id = ? AND kind = ?').bind(session.user.id, kind).first()
      return Response.json(row ? { data: JSON.parse(row.data), revision: row.revision } : { data: null, revision: 0 }, { headers: { 'Cache-Control': 'no-store' } })
    }
    if (request.method !== 'PUT') return new Response('Método não permitido', { status: 405 })
    if (request.headers.get('Origin') !== url.origin) return new Response('Origem inválida', { status: 403 })
    if (!request.headers.get('content-type')?.startsWith('application/json')) return new Response('Formato inválido', { status: 415 })
    const text = await request.text()
    if (new TextEncoder().encode(text).length > 1_000_000) return new Response('Dados muito grandes', { status: 413 })
    let body
    try { body = JSON.parse(text) } catch { return new Response('JSON inválido', { status: 400 }) }
    if (!Number.isSafeInteger(body.revision) || body.revision < 0 || !body.data || typeof body.data !== 'object' || Array.isArray(body.data)) return new Response('Dados inválidos', { status: 400 })
    const result = body.revision === 0
      ? await env.DB.prepare('INSERT INTO user_data (user_id, kind, data, revision) VALUES (?, ?, ?, 1) ON CONFLICT(user_id, kind) DO NOTHING RETURNING revision').bind(session.user.id, kind, JSON.stringify(body.data)).first()
      : await env.DB.prepare('UPDATE user_data SET data = ?, revision = revision + 1 WHERE user_id = ? AND kind = ? AND revision = ? RETURNING revision').bind(JSON.stringify(body.data), session.user.id, kind, body.revision).first()
    return result ? Response.json(result) : Response.json({ error: 'Os dados foram alterados em outro dispositivo.' }, { status: 409 })
  },
}
