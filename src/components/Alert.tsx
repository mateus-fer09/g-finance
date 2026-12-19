import { useEffect, useId, useRef } from 'react'
import type { AlertOptions } from './alertContext'

type AlertProps = AlertOptions & { onConfirm: () => void; onCancel: () => void }
export function Alert({ title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', onConfirm, onCancel }: AlertProps) {
  const titleId = useId()
  const messageId = useId()
  const panelRef = useRef<HTMLElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const cancelCallback = useRef(onCancel)
  useEffect(() => { cancelCallback.current = onCancel }, [onCancel])
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const oldOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    cancelRef.current?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); cancelCallback.current(); return }
      if (event.key !== 'Tab') return
      const buttons = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])
      if (!buttons.length) return
      if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1)?.focus() }
      else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0]?.focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('keydown', handleKey); document.body.style.overflow = oldOverflow; if (previous?.isConnected) previous.focus() }
  }, [])
  return <div className="alert-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onCancel() }}><section className="alert-panel panel" ref={panelRef} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={messageId}><div className="alert-icon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3 2.5 20h19L12 3Z"/><path d="M12 9v5m0 3h.01"/></svg></div><h2 id={titleId}>{title}</h2><p id={messageId}>{message}</p><div className="alert-actions"><button ref={cancelRef} type="button" className="secondary-button" onClick={onCancel}>{cancelLabel}</button><button type="button" className="primary-button" onClick={onConfirm}>{confirmLabel}</button></div></section></div>
}
