import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
type ModalProps = { title: string; onClose: () => void; children: ReactNode }
export function TransferModal({ title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose }, [onClose])
  useEffect(() => { const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null; const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; const items = () => Array.from(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])') ?? []); items()[0]?.focus(); function key(e: KeyboardEvent) { if (e.key === 'Escape') { closeRef.current(); return } if (e.key !== 'Tab') return; const list = items(); if (e.shiftKey && document.activeElement === list[0]) { e.preventDefault(); list.at(-1)?.focus() } else if (!e.shiftKey && document.activeElement === list.at(-1)) { e.preventDefault(); list[0]?.focus() } } document.addEventListener('keydown',key); return () => { document.removeEventListener('keydown',key); document.body.style.overflow = overflow; previous?.focus() } }, [])
  return <div className="profile-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}><section ref={ref} className="form-panel profile-modal panel" role="dialog" aria-modal="true" aria-labelledby="transfer-modal-title"><div className="form-heading"><div><div className="section-kicker">SEUS OBJETIVOS</div><h2 id="transfer-modal-title">{title}</h2></div><button className="close-button" type="button" aria-label="Fechar" onClick={onClose}>×</button></div>{children}</section></div>
}
