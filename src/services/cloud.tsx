import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { FinanceData } from '../types/finance'
import type { DistributionSettings } from '../types/distributions'
import { defaultSettings, validProfile } from '../utils/distributions'
import { isEntry, isBill, isTransfer } from '../utils/finance'
import { isCard, isGoal, isGoalTransfer, isInvoicePayment, isPurchase } from '../utils/cardsGoalsValidation'
import brandLogo from '../assets/logo/glorion.svg'
import { LoadingScreen } from '../components/LoadingScreen'
import '../styles/auth.css'

type Kind = 'finance' | 'distributions'
type User = { id: string; email: string; name?: string | null; image?: string | null }
type Snapshot<T> = { data: T | null; revision: number }
type Cloud = { user: User; finance: FinanceData; distributions: DistributionSettings; save: (kind: Kind, data: FinanceData | DistributionSettings) => void; error: string; pending: boolean; financeRevision: () => number; signOut: () => Promise<void> }
const Context = createContext<Cloud | null>(null)
const emptyFinance: FinanceData = { entries: [], bills: [], transfers: [], cards: [], cardPurchases: [], invoicePayments: [], goals: [], goalTransfers: [] }

function AuthBrand() {
  return <div className="auth-brand"><span className="auth-brand-mark"><img src={brandLogo} alt="" /></span><span>G Finance<small>Seu espaço financeiro</small></span></div>
}

function validFinance(data: FinanceData) {
  return data && Array.isArray(data.entries) && data.entries.every(isEntry) && Array.isArray(data.bills) && data.bills.every(isBill) && Array.isArray(data.transfers) && data.transfers.every(isTransfer) && Array.isArray(data.cards) && data.cards.every(isCard) && Array.isArray(data.cardPurchases) && data.cardPurchases.every(isPurchase) && Array.isArray(data.invoicePayments) && data.invoicePayments.every(isInvoicePayment) && Array.isArray(data.goals) && data.goals.every(isGoal) && Array.isArray(data.goalTransfers) && data.goalTransfers.every(isGoalTransfer) && (data.customExpenseCategories === undefined || (Array.isArray(data.customExpenseCategories) && data.customExpenseCategories.every(c => typeof c === 'string' && !!c.trim() && c.length <= 60)))
}
function validDistributions(data: DistributionSettings) {
  return data && Array.isArray(data.profiles) && data.profiles.length > 0 && data.profiles.every(validProfile) && new Set(data.profiles.map(p => p.id)).size === data.profiles.length && data.profiles.some(p => p.id === data.activeId)
}
async function getSnapshot<T>(kind: Kind): Promise<Snapshot<T>> {
  const response = await fetch(`/api/data?kind=${kind}`, { cache: 'no-store' })
  if (!response.ok) throw new Error('Não foi possível carregar os dados. Tente novamente.')
  return response.json()
}

// This hook and its provider intentionally share the same context.
// eslint-disable-next-line react-refresh/only-export-components
export function useCloud() { const value = useContext(Context); if (!value) throw new Error('CloudProvider ausente'); return value }

function Workspace({ children, signOut, user }: { children: ReactNode; signOut: () => Promise<void>; user: User }) {
  const [data, setData] = useState<{ finance: FinanceData; distributions: DistributionSettings } | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const revisions = useRef<Record<Kind, number>>({ finance: 0, distributions: 0 })
  const queues = useRef<Record<Kind, Promise<void>>>({ finance: Promise.resolve(), distributions: Promise.resolve() })
  const blocked = useRef(false)
  const pendingCount = useRef(0)
  useEffect(() => {
    let active = true
    Promise.all([getSnapshot<FinanceData>('finance'), getSnapshot<DistributionSettings>('distributions')]).then(([f, d]) => {
      if (!active) return
      if ((f.data && !validFinance(f.data)) || (d.data && !validDistributions(d.data))) throw new Error('Os dados salvos são inválidos. Nenhuma alteração será gravada.')
      revisions.current = { finance: f.revision, distributions: d.revision }
      setData({ finance: f.data ?? emptyFinance, distributions: d.data ?? defaultSettings })
    }).catch(e => { if (active) setError(e instanceof Error ? e.message : 'Erro ao carregar os dados.') })
    return () => { active = false }
  }, [])
  const save = useCallback((kind: Kind, next: FinanceData | DistributionSettings) => {
    setData(previous => previous ? { ...previous, [kind]: next } : previous)
    if (blocked.current) return
    pendingCount.current++; setPending(true)
    queues.current[kind] = queues.current[kind].then(async () => {
      if (blocked.current) return
      const response = await fetch(`/api/data?kind=${kind}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ revision: revisions.current[kind], data: next }) })
      if (!response.ok) throw new Error(response.status === 409 ? 'Os dados mudaram em outro dispositivo. Exporte suas alterações e recarregue a página para evitar sobrescrevê-las.' : 'Não foi possível salvar. Exporte suas alterações antes de recarregar a página.')
      const result = await response.json() as { revision: number }; revisions.current[kind] = result.revision
    }).catch(e => { blocked.current = true; setError(e instanceof Error ? e.message : 'Falha ao salvar.') }).finally(() => { pendingCount.current--; setPending(pendingCount.current > 0) })
  }, [])
  if (!data) return <LoadingScreen error={error} onRetry={() => window.location.reload()} onSignOut={() => void signOut().catch(() => setError('Não foi possível sair. Tente novamente.'))}/>
  return <Context.Provider value={{ ...data, user, save, error, pending, financeRevision: () => revisions.current.finance, signOut }}>{children}</Context.Provider>
}

export function CloudProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [sessionError, setSessionError] = useState('')
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { let active = true; fetch('/api/auth/get-session', { cache: 'no-store' }).then(async response => { if (!response.ok) throw new Error(); const result = await response.json(); if (active) setUser(result?.user ?? null) }).catch(() => { if (active) setSessionError('Não foi possível verificar sua sessão. Tente novamente.') }).finally(() => { if (active) setCheckingSession(false) }); return () => { active = false } }, [])
  async function submit(event: FormEvent) {
    event.preventDefault(); setLoading(true); setError('')
    try {
      const response = await fetch(`/api/auth/${mode === 'login' ? 'sign-in' : 'sign-up'}/email`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim().toLowerCase(), password, ...(mode === 'signup' ? { name: email.trim().split('@')[0] } : {}) }) })
      if (!response.ok) throw new Error(mode === 'login' ? 'Não foi possível entrar. Confira o e-mail e a senha.' : 'Não foi possível criar a conta. Verifique os dados e tente novamente.')
      const result = await response.json(); setUser(result.user); setPassword('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de conexão.') } finally { setLoading(false) }
  }
  async function signOut() { const response = await fetch('/api/auth/sign-out', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); if (!response.ok) throw new Error('Não foi possível sair. Tente novamente.'); setUser(null); setError('') }
  if (checkingSession || sessionError) return <LoadingScreen error={sessionError} onRetry={() => window.location.reload()}/>
  if (user) return <Workspace key={user.id} user={user} signOut={signOut}>{children}</Workspace>
  return <main className="auth-page">
    <div className="auth-shell">
      <AuthBrand/>
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-heading">
          <span className="auth-eyebrow"><span aria-hidden="true"/> SEU ESPAÇO FINANCEIRO</span>
          <h1>{mode === 'login' ? 'Bem-vindo de volta.' : 'Crie sua conta.'}</h1>
          <p>{mode === 'login' ? 'Entre para acompanhar suas finanças com clareza.' : 'Comece a organizar suas finanças em um só lugar.'}</p>
        </div>
        <div className="auth-fields">
          <label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" placeholder="seu@email.com" required maxLength={254}/></label>
          <label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'login' ? 'Digite sua senha' : 'Mínimo de 12 caracteres'} minLength={12} maxLength={128} required/></label>
          {mode === 'signup' && <small>A recuperação de senha é feita pelo responsável pelo sistema.</small>}
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" type="submit" disabled={loading}>{loading ? 'Aguarde…' : mode === 'login' ? 'Entrar' : 'Criar conta'}<span aria-hidden="true">→</span></button>
        <div className="auth-switch-row"><span>{mode === 'login' ? 'Ainda não tem uma conta?' : 'Já tem uma conta?'}</span><button className="auth-switch" type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError('') }}>{mode === 'login' ? 'Criar conta' : 'Fazer login'}</button></div>
      </form>
      <p className="auth-footer">Um passo de cada vez, mais perto dos seus objetivos.</p>
    </div>
  </main>
}
