import { useAlert } from '../components/alertContext'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { DistributionProfile, DistributionSettings } from '../types/distributions'
import { formatPercent } from '../utils/distributions'
export type Row = { name: string; percent: string; destination: 'reserve' | 'savings' | 'none' }
type ProfileDraft = { id: string | null; name: string; rows: Row[] }
function parsePercent(value: string) { if (!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(value)) return null; const [whole, decimal = ''] = value.replace(',', '.').split('.'); const result = Number(whole) * 100 + Number(decimal.padEnd(2, '0')); return result <= 10000 ? result : null }

export function useDistributionEditor(settings: DistributionSettings, onChange: (settings: DistributionSettings) => void) {
  const { confirm } = useAlert()
  const [draft, setDraft] = useState<ProfileDraft | null>(null)
  const [error, setError] = useState('')
  const modalRef = useRef<HTMLElement>(null)
  const modalOpen = draft !== null
  useEffect(() => {
    if (!modalOpen) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const focusable = () => Array.from(modalRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? [])
    modalRef.current?.querySelector<HTMLInputElement>('input')?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setDraft(null); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus() }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('keydown', handleKey); document.body.style.overflow = previousOverflow; previous?.focus() }
  }, [modalOpen])
  const start = (profile?: DistributionProfile) => { setError(''); setDraft(profile ? { id: profile.id, name: profile.name, rows: profile.categories.map(category => ({ name: category.name, percent: formatPercent(category.basisPoints), destination: category.destination ?? 'none' })) } : { id: null, name: '', rows: [{ name: 'Reserva de Emergência', percent: '', destination: 'reserve' }, { name: 'Poupança', percent: '', destination: 'savings' }] }) }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    const categories = draft.rows.map(row => ({ name: row.name.trim(), basisPoints: parsePercent(row.percent), destination: row.destination }))
    if (!draft.name.trim() || categories.some(category => !category.name || category.basisPoints === null) || categories.reduce((sum, category) => sum + (category.basisPoints ?? 0), 0) !== 10000) { setError('Informe o nome do perfil, categorias e percentuais válidos que somem exatamente 100%.'); return }
    if (!categories.some(category => category.destination === 'reserve' && (category.basisPoints ?? 0) > 0) || !categories.some(category => category.destination === 'savings' && (category.basisPoints ?? 0) > 0)) { setError('Defina pelo menos uma categoria com percentual maior que zero para Reserva e outra para Poupança.'); return }
    const profile: DistributionProfile = { id: draft.id ?? crypto.randomUUID(), name: draft.name.trim(), categories: categories.map(category => ({ name: category.name, basisPoints: category.basisPoints!, destination: category.destination })) }
    onChange({ ...settings, profiles: draft.id ? settings.profiles.map(item => item.id === draft.id ? profile : item) : [...settings.profiles, profile] })
    setDraft(null); setError('')
  }
  async function remove(profile: DistributionProfile) { if (settings.profiles.length < 2 || profile.id === settings.activeId) return; if (await confirm({ title: 'Excluir perfil?', message: `O perfil “${profile.name}” será removido.`, confirmLabel: 'Excluir' })) onChange({ ...settings, profiles: settings.profiles.filter(item => item.id !== profile.id) }) }
  const total = draft?.rows.reduce((sum, row) => sum + (parsePercent(row.percent) ?? 0), 0) ?? 0
  return { draft, setDraft, error, modalRef, start, submit, remove, total }
}
