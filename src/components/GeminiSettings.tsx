import { useEffect, useState } from 'react'

export function GeminiSettings() {
  const [configured, setConfigured] = useState(false)
  const [key, setKey] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => { fetch('/api/ai/key', { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject()).then(v => setConfigured(v.configured)).catch(() => setMessage('Não foi possível verificar a configuração da IA.')) }, [])
  async function save(remove = false) {
    setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/ai/key', remove ? { method: 'DELETE' } : { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, billingConfirmed: confirmed }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error)
      setConfigured(!remove); setKey(''); setConfirmed(false); setMessage(remove ? 'Chave removida.' : 'Chave salva com segurança.')
    } catch (e) { setMessage(e instanceof Error ? e.message : 'Falha ao salvar.') } finally { setBusy(false) }
  }
  return <div className="settings-card panel ai-settings"><div className="settings-card-heading"><div><span className="settings-kicker">INTELIGÊNCIA ARTIFICIAL</span><h2>Conexão com Gemini</h2><p>Use sua própria chave para conversar sobre suas finanças.</p></div><span className="ai-status">{configured ? '● Conectado' : '○ Não configurado'}</span></div>
    <p>Suas perguntas, partes da conversa e os dados necessários para responder serão enviados ao Google e podem gerar cobrança. Use um projeto com faturamento ativo. <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Leia os termos do Gemini</a>.</p>
    <label className="ai-field">Chave da API Gemini<input type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder={configured ? 'Digite uma nova chave para substituir' : 'Cole sua chave da API'} maxLength={256}/></label>
    <label className="ai-check"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/> Confirmo que o projeto associado à chave tem faturamento ativo. Esta condição é declarada por mim e não é verificada automaticamente.</label>
    <div className="ai-actions"><button type="button" className="ai-primary" onClick={() => void save()} disabled={busy || !key.trim() || !confirmed}>Salvar chave</button>{configured && <button type="button" className="ai-secondary" onClick={() => void save(true)} disabled={busy}>Remover chave</button>}</div>
    {message && <p role="status">{message}</p>}
  </div>
}
