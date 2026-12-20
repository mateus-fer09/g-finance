import brandLogo from '../assets/logo/glorion.svg'
import { Icon } from './Icon'
import type { IconName } from './Icon'
import '../styles/loading.css'

const navigation: [string, IconName][] = [
  ['Dashboard', 'grid'], ['Receitas', 'wallet'], ['Movimentações', 'list'],
  ['Contas a pagar', 'wallet'], ['Reserva', 'shield'], ['Poupança', 'growth'],
  ['Cartões', 'wallet'], ['Metas', 'spark'], ['Relatórios', 'list'], ['Distribuições', 'spark'],
]

export function LoadingScreen({ error, onRetry, onSignOut }: { error?: string; onRetry?: () => void; onSignOut?: () => void }) {
  return <div className="loading-screen">
    <div className="loading-layout" aria-hidden="true">
      <aside className="loading-sidebar">
        <div className="loading-brand"><span><img src={brandLogo} alt=""/></span><strong>G Finance</strong></div>
        <div className="loading-divider"/>
        <div className="loading-navigation">{navigation.map(([title, icon]) => <div key={title} className={title === 'Dashboard' ? 'loading-nav-current' : ''}><Icon name={icon} size={21}/><span>{title}</span></div>)}</div>
      </aside>
      <main className="loading-main">
        <div className="ambient ambient-one"/><div className="ambient ambient-two"/><div className="ambient ambient-three"/>
        <div className="content-wrap">
          <header className="topbar"><span className="loading-mobile-menu"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span><div className="breadcrumb">G FINANCE <span>/</span> <strong>DASHBOARD</strong></div></header>
          <div className="page-heading"><div><div className="eyebrow"><span/> PLANEJAMENTO FINANCEIRO</div><h1>Seu dinheiro, com propósito.</h1><p>Uma visão clara para seguir em frente.</p></div></div>
          <div className="summary-grid loading-summary"><div className="panel"/><div className="panel"/><div className="panel summary-balance"/></div>
          <div className="savings-summary loading-savings"><div className="panel"/><div className="panel"/></div>
          <div className="panel loading-bills"/>
          <div className="savings-summary loading-savings"><div className="panel"/><div className="panel"/></div>
        </div>
      </main>
    </div>
    <div className="loading-message" role={error ? 'alert' : 'status'} aria-live="polite">
      <span>{error || 'Carregando seus dados…'}</span>
      {error && <div className="loading-actions">{onRetry && <button type="button" onClick={onRetry}>Tentar novamente</button>}{onSignOut && <button type="button" onClick={onSignOut}>Sair da conta</button>}</div>}
    </div>
  </div>
}
