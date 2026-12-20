import brandLogo from '../assets/logo/glorion.svg'
import { useEffect, useRef } from 'react'
import type { AppController } from '../hooks/useAppController'
import type { Screen } from '../types/app'
import { Icon } from './Icon'
import type { IconName } from './Icon'
const titles: Record<Screen, string> = { dashboard: 'Dashboard', receitas: 'Receitas', movimentacoes: 'Movimentações', distribuicoes: 'Distribuições', contas: 'Contas a pagar', reserva: 'Reserva', poupanca: 'Poupança', cartoes: 'Cartões', metas: 'Metas', relatorios: 'Relatórios', configuracoes: 'Configurações', chat: 'Assistente IA' }
export function Sidebar({ app, isMobile, mobileOpen, onMobileClose }: { app: AppController; isMobile: boolean; mobileOpen: boolean; onMobileClose: () => void }) {
 const { screen, sidebarExpanded, setSidebarExpanded, navigate } = app
 const sidebarRef = useRef<HTMLElement>(null)
 useEffect(() => {
  if (!isMobile || !mobileOpen) return
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
  const overflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  const buttons = () => Array.from(sidebarRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? []).filter(button => button.getClientRects().length > 0)
  sidebarRef.current?.querySelector<HTMLButtonElement>('.mobile-menu-close')?.focus()
  const focusFrame = requestAnimationFrame(() => sidebarRef.current?.querySelector<HTMLButtonElement>('.mobile-menu-close')?.focus())
  function handleKey(event: KeyboardEvent) {
   if (event.key === 'Escape') { event.preventDefault(); onMobileClose(); return }
   if (event.key !== 'Tab') return
   const items = buttons()
   if (!items.length) return
   if (!sidebarRef.current?.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? items[items.length - 1] : items[0]).focus(); return }
   if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus() }
   else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus() }
  }
  document.addEventListener('keydown', handleKey)
  return () => { cancelAnimationFrame(focusFrame); document.removeEventListener('keydown', handleKey); document.body.style.overflow = overflow; if (previous?.isConnected && previous.getClientRects().length) previous.focus() }
 }, [isMobile, mobileOpen, onMobileClose])
 function selectPage(next: Screen) { navigate(next); if (isMobile) onMobileClose() }
 return <aside ref={sidebarRef} id="app-sidebar" className={`sidebar${isMobile && mobileOpen ? ' mobile-menu-open' : ''}`} role={isMobile && mobileOpen ? 'dialog' : undefined} aria-modal={isMobile && mobileOpen ? true : undefined} aria-label={isMobile && mobileOpen ? 'Menu de navegação' : undefined} aria-hidden={isMobile && !mobileOpen ? true : undefined} inert={isMobile && !mobileOpen}><div className="sidebar-header"><div className="brand-mark"><img src={brandLogo} alt="G Finance"/></div><span className="sidebar-brand" aria-hidden="true">G Finance</span><button type="button" className="mobile-menu-close" aria-label="Fechar menu" onClick={onMobileClose}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div><div className="side-divider"/><nav id="main-navigation" className="side-nav" aria-label="Navegação principal">{([['dashboard', 'grid'], ['receitas', 'wallet'], ['movimentacoes', 'list'], ['contas', 'wallet'], ['reserva', 'shield'], ['poupanca', 'growth'], ['cartoes', 'wallet'], ['metas', 'spark'], ['relatorios', 'list'], ['distribuicoes', 'spark'], ['chat', 'spark']] as [Screen, IconName][]).map(([key, icon]) => <button type="button" key={key} onClick={() => selectPage(key)} className={`side-link ${screen === key ? 'side-current' : ''}`} aria-label={titles[key]} aria-current={screen === key ? 'page' : undefined} title={titles[key]}><Icon name={icon} size={21}/><span className="nav-label">{titles[key]}</span></button>)}</nav><button type="button" className="sidebar-toggle" aria-label={sidebarExpanded ? 'Recolher menu' : 'Expandir menu'} aria-expanded={sidebarExpanded} aria-controls="main-navigation" onClick={() => setSidebarExpanded(value => !value)} title={sidebarExpanded ? 'Recolher menu' : 'Expandir menu'}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18"/><path d={sidebarExpanded ? 'm16 9-3 3 3 3' : 'm13 9 3 3-3 3'}/></svg><span>Recolher menu</span></button></aside>
}
