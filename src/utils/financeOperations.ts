import type { FinanceData } from '../types/finance'
import { validTransferHistory } from './finance.ts'

export function balanceThroughMonth(data: FinanceData, month: string) {
  return data.entries.filter(entry => entry.date.slice(0, 7) <= month).reduce((sum, entry) => sum + (entry.type === 'income' ? entry.cents : -entry.cents), 0) - data.transfers.filter(transfer => transfer.date.slice(0, 7) <= month).reduce((sum, transfer) => sum + (transfer.kind === 'deposit' ? transfer.cents : -transfer.cents), 0) - (data.goalTransfers ?? []).filter(transfer => transfer.date.slice(0, 7) <= month).reduce((sum, transfer) => sum + (transfer.kind === 'deposit' ? transfer.cents : -transfer.cents), 0)
}
export function removeIncomeWithTransfers(data: FinanceData, incomeId: string): FinanceData | null {
  const transfers = data.transfers.filter(transfer => transfer.incomeId !== incomeId)
  if (!validTransferHistory(transfers, 'reserve') || !validTransferHistory(transfers, 'savings')) return null
  return { ...data, entries: data.entries.filter(entry => entry.id !== incomeId), transfers }
}
