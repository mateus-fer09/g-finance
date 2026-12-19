import type { FinanceData } from '../types/finance'
import { useCloud } from '../services/cloud'
export function useFinanceState() {
  const cloud = useCloud()
  return { finance: cloud.finance, storageError: cloud.error, saveFinance: (next: FinanceData) => cloud.save('finance', next) }
}
