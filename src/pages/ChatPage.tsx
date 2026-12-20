import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { useCloud } from '../services/cloud'
import '../styles/chat.css'

type Conversation = { id: string; title: string; updated_at: number }
type Message = { id: string; role: 'user' | 'model'; content: string }
const classes = new Set('rounded-xl rounded-lg p-4 p-3 mb-4 mt-4 font-bold font-semibold text-sm text-lg text-emerald-700 bg-emerald-50 border border-emerald-200 grid gap-3'.split(' '))
function formatted(text: string) {
  const html = marked.parse(text, { async: false, breaks: true }) as string
  const safe = DOMPurify.sanitize(html, { ALLOWED_TAGS: ['p','br','strong','em','del','h1','h2','h3','h4','ul','ol','li','blockquote','pre','code','table','thead','tbody','tr','th','td','hr','div','span','a'], ALLOWED_ATTR: ['class','href','title'], ALLOW_DATA_ATTR: false })
  const doc = new DOMParser().parseFromString(safe, 'text/html')
  doc.querySelectorAll('[class]').forEach(element => { const allowed = [...element.classList].filter(c => classes.has(c)); if (allowed.length) element.setAttribute('class', allowed.join(' ')); else element.removeAttribute('class') })
  doc.querySelectorAll('a').forEach(element => { const href = element.getAttribute('href') || ''; if (!/^https?:\/\//i.test(href)) element.removeAttribute('href'); else { element.setAttribute('target','_blank'); element.setAttribute('rel','noopener noreferrer') } })
  return doc.body.innerHTML
}
async function api<T>(url: string, init?: RequestInit): Promise<T> { const response = await fetch(url, { cache: 'no-store', ...init }); const value = await response.json(); if (!response.ok) throw new Error(value.error || 'Não foi possível concluir a solicitação.'); return value as T }
export default function ChatPage({ onSettings }: { onSettings: () => void }) {
  const cloud = useCloud()
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [current, setCurrent] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [configured, setConfigured] = useState(false)
  const [error, setError] = useState('')
  async function refresh() { const result = await api<{ conversations: Conversation[] }>('/api/ai/conversations'); setConversations(result.conversations) }
  useEffect(() => { let active = true; Promise.all([api<{ conversations: Conversation[] }>('/api/ai/conversations'), api<{ configured: boolean }>('/api/ai/key')]).then(([list,key]) => { if (active) { setConversations(list.conversations); setConfigured(key.configured) } }).catch(() => { if (active) setError('Não foi possível carregar o assistente.') }); return () => { active = false } }, [])
  useEffect(() => { if (!current) return; let active = true; api<{ messages: Message[] }>(`/api/ai/conversations/${current}/messages`).then(result => { if (active) setMessages(result.messages) }).catch(() => { if (active) setError('Não foi possível carregar a conversa.') }); return () => { active = false } }, [current])
  async function create() { const result = await api<{ id: string }>('/api/ai/conversations', { method: 'POST' }); await refresh(); setMessages([]); setCurrent(result.id); return result.id }
  async function submit(event: FormEvent) {
    event.preventDefault(); if (!text.trim() || busy || cloud.pending || cloud.error) return
    const message = text.trim()
    setBusy(true); setError('')
    try { const id = current || await create(); setText(''); setMessages(previous => [...previous,{ id: 'pending', role: 'user', content: message }]); const result = await api<{ answer: string }>(`/api/ai/conversations/${id}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message, financeRevision: cloud.financeRevision() }) }); setMessages(previous => [...previous.filter(m => m.id !== 'pending'),{ id: crypto.randomUUID(), role: 'user', content: message },{ id: crypto.randomUUID(), role: 'model', content: result.answer }]); await refresh() }
    catch (e) { setMessages(previous => previous.filter(m => m.id !== 'pending')); setText(message); setError(e instanceof Error ? e.message : 'Falha de conexão.') } finally { setBusy(false) }
  }
  async function remove() { if (!current || !window.confirm('Excluir esta conversa?')) return; try { await api(`/api/ai/conversations/${current}`, { method: 'DELETE' }); setCurrent(''); setMessages([]); await refresh() } catch { setError('Não foi possível excluir a conversa.') } }
  return <section className="ai-shell" aria-label="Assistente financeiro">
    <aside className="ai-sidebar"><div className="ai-sidebar-head"><div><span className="ai-kicker">SEU ESPAÇO</span><h2>Conversas</h2></div><span className="ai-spark">✳</span></div><button className="ai-new" type="button" disabled={busy} onClick={() => { setCurrent(''); setMessages([]); setError('') }}>＋ <span>Nova conversa</span></button><div className="ai-history">{conversations.map(c => <button type="button" key={c.id} disabled={busy} onClick={() => { setCurrent(c.id); setMessages([]); setError('') }} className={current === c.id ? 'active' : ''}>▤ <span>{c.title}</span></button>)}{!conversations.length && <p>Suas conversas aparecerão aqui.</p>}</div><div className="ai-sidebar-note">✧ <span>Mais clareza para cada decisão.</span></div></aside>
    <div className="ai-main"><header className="ai-chat-header"><div className="ai-avatar">✳</div><div><strong>Assistente financeiro</strong><span>Seu dinheiro, com mais clareza</span></div>{current && <button type="button" className="ai-delete" disabled={busy} onClick={() => void remove()}>Excluir conversa</button>}</header>
      <div className="ai-messages" aria-live="polite">{!messages.length && <div className="ai-welcome"><div className="ai-welcome-icon">✳</div><span className="ai-kicker">SEU ASSISTENTE PESSOAL</span><h2>Vamos entender seu dinheiro?</h2><p>Pergunte sobre suas finanças e transforme seus números em boas decisões.</p><div className="ai-suggestions">{['Quanto gastei neste mês?', 'Como estão minhas metas?', 'Quais foram minhas maiores despesas?'].map(s => <button type="button" key={s} onClick={() => setText(s)}>{s} <span>↗</span></button>)}</div></div>}
      {messages.map(m => <div key={m.id} className={`ai-message ${m.role}`}><div className="ai-message-avatar">{m.role === 'model' ? '✳' : '●'}</div><div><strong>{m.role === 'model' ? 'Assistente' : 'Você'}</strong>{m.role === 'model' ? <div className="ai-markdown" dangerouslySetInnerHTML={{ __html: formatted(m.content) }}/> : <p>{m.content}</p>}</div></div>)}{busy && <div className="ai-thinking" role="status">✳ &nbsp; Analisando seus dados…</div>}</div>
      <div className="ai-compose-area">{!configured && <p className="ai-notice">Para começar, <button type="button" onClick={onSettings}>configure sua chave Gemini</button>.</p>}{cloud.pending && <p className="ai-notice">Aguarde a sincronização dos dados financeiros.</p>}{cloud.error && <p className="ai-notice">Resolva o erro de sincronização antes de consultar a IA.</p>}{error && <p className="ai-notice" role="alert">{error}</p>}<form className="ai-compose" onSubmit={submit}><label className="ai-sr" htmlFor="ai-question">Sua pergunta</label><textarea id="ai-question" value={text} onChange={e => setText(e.target.value)} placeholder="Pergunte sobre suas finanças..." maxLength={4000} rows={2} disabled={!configured || busy}/><button type="submit" aria-label="Enviar mensagem" disabled={!configured || busy || cloud.pending || !!cloud.error || !text.trim()}>↑</button></form><p className="ai-disclaimer">A IA pode cometer erros. Confira informações importantes.</p></div>
    </div>
  </section>
}
