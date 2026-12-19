import { useAlert } from '../components/alertContext'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { localDate, parseAmount, validDate, validTransferHistory } from '../utils/finance'
import type { Destination, FinanceData, Transfer } from '../types/finance'
export function useSavings(destination: Destination, month: string, data: FinanceData, onChange: (data: FinanceData) => void) {
  const { confirm } = useAlert()
  const [kind, setKind] = useState<'deposit'|'withdrawal'|null>(null)
  const [amount, setAmount] = useState(''); const [date, setDate] = useState(localDate()); const [error, setError] = useState('')
  const rows = data.transfers.filter(t => t.destination === destination && t.date.startsWith(month)).sort((a,b) => b.date.localeCompare(a.date))
  function start(next: 'deposit'|'withdrawal') { setAmount(''); setDate(localDate().startsWith(month) ? localDate() : `${month}-01`); setError(''); setKind(next) }
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const cents = parseAmount(amount); if (!kind || !cents || !validDate(date)) { setError('Informe uma data válida e um valor positivo com até duas casas decimais.'); return } const transfer: Transfer = { id: crypto.randomUUID(), destination, kind, date, cents }; const transfers = [...data.transfers, transfer]; if (!validTransferHistory(transfers,destination)) { setError('O resgate excede o saldo disponível na data escolhida ou em uma data posterior.'); return } onChange({ ...data, transfers }); setKind(null) }
  async function undo(t: Transfer) { const transfers = data.transfers.filter(item => item.id !== t.id); if (!validTransferHistory(transfers,destination)) { setError('Não é possível desfazer esta aplicação: há resgates posteriores que dependem dela.'); return } if (await confirm({ title: 'Desfazer movimentação?', message: 'Esta movimentação será removida e os saldos serão atualizados.', confirmLabel: 'Desfazer' })) { onChange({ ...data, transfers }); setError('') } }
  return { kind, setKind, amount, setAmount, date, setDate, error, rows, start, submit, undo }
}
