import { useAlert } from '../components/alertContext'
import { defaultExpenseCategories } from '../utils/expenseCategories'
import { defaultPayment } from '../types/payment'
import { addCardPurchase, makeInstallments } from '../utils/cardsGoals'
import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Destination, Entry } from '../types/finance'
import type { Draft, Screen } from '../types/app'
import { distribute } from '../utils/distributions'
import { getOccurrences, localDate, parseAmount, sources, status, validDate } from '../utils/finance'
import { balanceThroughMonth, removeIncomeWithTransfers } from '../utils/financeOperations'
import { useFinanceState } from './useFinanceState'
import { useDistributionState } from './useDistributionState'
function dateForMonth(month: string) { const today = localDate(); return today.startsWith(month) ? today : `${month}-01` }
function newDraft(type: Draft['type'], month: string): Draft { return { type, source: sources[0], title: '', description: '', category: '', date: dateForMonth(month), amount: '', payment: defaultPayment } }


export function useAppController() {
  const { confirm } = useAlert()
  const { distributionSettings, distributionError, saveDistributions } = useDistributionState()
  const { finance, storageError, saveFinance } = useFinanceState()
  const { entries, bills, transfers } = finance
  const [screen, setScreen] = useState<Screen>('dashboard')
  const [sidebarExpanded, setSidebarExpanded] = useState(true)
  const [month, setMonth] = useState(localDate().slice(0, 7))
  const [incomeToDelete, setIncomeToDelete] = useState<Entry | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [suggestion, setSuggestion] = useState<{ incomeId: string; date: string; profileName: string; suggestions: Record<Destination, number> } | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [formError, setFormError] = useState('')
  const formRef = useRef<HTMLElement>(null)
  const isFormOpen = draft !== null
  useEffect(() => {
    if (!isFormOpen) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const panel = formRef.current
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>('button, input, select, textarea, [tabindex]:not([tabindex="-1"])') ?? []).filter(element => !element.hasAttribute('disabled'))
    focusable()[0]?.focus()
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') { setDraft(null); return }
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items[items.length - 1].focus() }
      else if (!event.shiftKey && document.activeElement === items[items.length - 1]) { event.preventDefault(); items[0].focus() }
    }
    document.addEventListener('keydown', handleKey)
    return () => { document.removeEventListener('keydown', handleKey); previous?.focus() }
  }, [isFormOpen])
  const expenseCategories = [...defaultExpenseCategories, ...(finance.customExpenseCategories ?? [])]
  const monthly = entries.filter(entry => entry.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date))
  const income = monthly.filter(entry => entry.type === 'income')
  const incomeTotal = income.reduce((sum, entry) => sum + entry.cents, 0)
  const expenseTotal = monthly.filter(entry => entry.type === 'expense').reduce((sum, entry) => sum + entry.cents, 0)
  const accumulatedBalance = balanceThroughMonth(finance, month)
  const monthlyTransfers = transfers.filter(t => t.date.startsWith(month))
  const billOccurrences = getOccurrences(bills, month)
  const openBills = billOccurrences.filter(item => !item.payment)
  const lateBills = openBills.filter(item => status(item) === 'Atrasada')
  const activeProfile = distributionSettings.profiles.find(profile => profile.id === distributionSettings.activeId) ?? distributionSettings.profiles[0]
  const amounts = distribute(incomeTotal, activeProfile.categories)
  function save(next: Entry[]) { saveFinance({ ...finance, entries: next }) }
  function startNew(type: Draft['type']) { setEditingId(null); setFormError(''); setDraft(newDraft(type, month)) }
  function edit(entry: Entry) { setEditingId(entry.id); setFormError(''); setDraft({ ...newDraft(entry.type, month), date: entry.date, amount: (entry.cents / 100).toFixed(2).replace('.', ','), ...(entry.type === 'income' ? { source: entry.source } : { title: entry.title, description: entry.description, category: entry.category ?? '' }) }) }
  async function remove(entry: Entry) { if (entry.type === 'income' && transfers.some(t => t.incomeId === entry.id)) { setDeleteError(''); setIncomeToDelete(entry); return } if (await confirm({ title: 'Excluir lançamento?', message: 'Deseja excluir este lançamento? Esta ação não pode ser desfeita.', confirmLabel: 'Excluir' })) save(entries.filter(item => item.id !== entry.id)) }
  function confirmIncomeDeletion() { if (!incomeToDelete) return; const next = removeIncomeWithTransfers(finance, incomeToDelete.id); if (!next) { setDeleteError('Não é possível excluir esta receita porque há resgates que dependem das aplicações vinculadas. Desfaça esses resgates antes de continuar.'); return } saveFinance(next); setIncomeToDelete(null); setDeleteError('') }
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (!draft) return; const cents = parseAmount(draft.amount); if (!cents || !validDate(draft.date) || (draft.type === 'expense' && !draft.title.trim())) { setFormError('Preencha os campos obrigatórios com uma data válida e um valor positivo de até R$ 1.000.000.000,00, com até duas casas decimais.'); return } if (draft.type === 'expense' && !draft.category.trim()) { setFormError('Selecione uma categoria para o gasto.'); return } if (draft.type === 'expense' && !editingId && draft.payment.method === 'card') { const card = finance.cards.find(item => item.id === draft.payment.cardId); const count = Number(draft.payment.installments); if (!card || !Number.isInteger(count) || count < 1 || count > 360 || cents < count) { setFormError('Selecione um cartão e informe entre 1 e 360 parcelas de pelo menos R$ 0,01.'); return } const purchase = { id: crypto.randomUUID(), cardId: card.id, title: draft.title.trim(), description: draft.description.trim(), category: draft.category, date: draft.date, cents, installments: makeInstallments(card,draft.date,cents,count) }; const error = addCardPurchase(finance,purchase); if (error) { setFormError(error); return } saveFinance({ ...finance, cardPurchases: [...finance.cardPurchases,purchase] }); setMonth(draft.date.slice(0,7)); setDraft(null); setFormError(''); return } const base = { id: editingId ?? crypto.randomUUID(), cents, date: draft.date }; const entry: Entry = draft.type === 'income' ? { ...base, type: 'income', source: draft.source } : { ...base, type: 'expense', title: draft.title.trim(), description: draft.description.trim(), category: draft.category };  save(editingId ? entries.map(item => item.id === editingId ? entry : item) : [...entries, entry]); if (!editingId && entry.type === 'income') { const allocated = distribute(cents, activeProfile.categories); const suggestions: Record<Destination,number> = { reserve: 0, savings: 0 }; activeProfile.categories.forEach((category,index) => { if (category.destination === 'reserve' || category.destination === 'savings') suggestions[category.destination] += allocated[index] }); setSuggestion({ incomeId: entry.id, date: entry.date, profileName: activeProfile.name, suggestions }) } setMonth(entry.date.slice(0, 7)); setDraft(null); setEditingId(null); setFormError('') }
  function navigate(next: Screen) { setScreen(next); setDraft(null); setFormError('') }

  return { expenseCategories, screen, sidebarExpanded, setSidebarExpanded, month, setMonth, incomeToDelete, setIncomeToDelete, deleteError, setDeleteError, suggestion, setSuggestion, draft, setDraft, editingId, formError, formRef, monthly, income, incomeTotal, expenseTotal, accumulatedBalance, monthlyTransfers, openBills, lateBills, activeProfile, amounts, transfers, finance, storageError, distributionSettings, distributionError, saveFinance, saveDistributions, startNew, edit, remove, confirmIncomeDeletion, submit, navigate }
}
export type AppController = ReturnType<typeof useAppController>
