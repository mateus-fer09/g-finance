import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

type Option = { value: string; label: string; disabled?: boolean }
type CustomSelectProps = { label: string; value: string; options: Option[]; onChange: (value: string) => void; placeholder?: string; disabled?: boolean }

export function CustomSelect({ label, value, options, onChange, placeholder = 'Selecione uma opção', disabled = false }: CustomSelectProps) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [opensUp, setOpensUp] = useState(false)
  const container = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const listId = useId()
  const selected = options.find(option => option.value === value)
  const findEnabled = (start: number, direction: 1 | -1) => { for (let i = start; i >= 0 && i < options.length; i += direction) if (!options[i].disabled) return i; return -1 }
  function show(direction: 1 | -1 = 1) { const bounds = container.current?.getBoundingClientRect(); const panel = container.current?.closest('.form-panel, .profile-modal')?.getBoundingClientRect(); if (bounds) { const bottom = Math.min(window.innerHeight, panel?.bottom ?? window.innerHeight); const top = Math.max(0, panel?.top ?? 0); setOpensUp(bottom - bounds.bottom < 180 && bounds.top - top > bottom - bounds.bottom) } const selectedIndex = options.findIndex(option => option.value === value && !option.disabled); setActiveIndex(selectedIndex >= 0 ? selectedIndex : findEnabled(direction === 1 ? 0 : options.length - 1, direction)); setOpen(true) }
  function choose(index: number) { const option = options[index]; if (!option || option.disabled) return; onChange(option.value); setOpen(false); trigger.current?.focus() }
  function keyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); return }
    if (event.key === 'Tab') { setOpen(false); return }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); const direction = event.key === 'ArrowDown' ? 1 : -1; if (!open) { show(direction); return } const next = findEnabled(activeIndex + direction, direction); if (next !== -1) setActiveIndex(next); return }
    if (open && (event.key === 'Home' || event.key === 'End')) { event.preventDefault(); const next = findEnabled(event.key === 'Home' ? 0 : options.length - 1, event.key === 'Home' ? 1 : -1); if (next !== -1) setActiveIndex(next); return }
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (open) choose(activeIndex); else show() }
  }
  useEffect(() => { if (!open) return; const close = (event: MouseEvent) => { if (!container.current?.contains(event.target as Node)) setOpen(false) }; document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close) }, [open])
  useEffect(() => { if (open && activeIndex >= 0) document.getElementById(`${listId}-option-${activeIndex}`)?.scrollIntoView({ block: 'nearest' }) }, [activeIndex, listId, open])
  return <div className={`custom-select-field${open ? ' is-open' : ''}`} ref={container}><span className="custom-select-label" id={`${listId}-label`}>{label}</span><button ref={trigger} type="button" className="custom-select-trigger" role="combobox" aria-labelledby={`${listId}-label ${listId}-value`} aria-expanded={open} aria-controls={listId} aria-haspopup="listbox" aria-activedescendant={open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined} disabled={disabled} onClick={() => open ? setOpen(false) : show()} onKeyDown={keyDown}><span id={`${listId}-value`} className={selected ? '' : 'custom-select-placeholder'}>{selected?.label ?? placeholder}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>{open && <div id={listId} className={`custom-select-options${opensUp ? ' opens-up' : ''}`} role="listbox" aria-labelledby={`${listId}-label`}>{options.map((option, index) => <div key={option.value} id={`${listId}-option-${index}`} role="option" aria-selected={option.value === value} aria-disabled={option.disabled || undefined} className={`custom-select-option${index === activeIndex ? ' is-active' : ''}${option.value === value ? ' is-selected' : ''}`} onMouseEnter={() => { if (!option.disabled) setActiveIndex(index) }} onMouseDown={event => event.preventDefault()} onClick={() => choose(index)}>{option.label}{option.value === value && <span aria-hidden="true">✓</span>}</div>)}{options.length === 0 && <div className="custom-select-empty">Nenhuma opção disponível.</div>}</div>}</div>
}
