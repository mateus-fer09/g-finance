import { useState } from 'react'
import type { FinanceData } from '../types/finance'
import { loadFinance, persistFinance } from '../services/financeStorage'
export function useFinanceState() {
  const [initial] = useState(loadFinance)
  const [finance, setFinance] = useState<FinanceData>(initial.data)
  const [storageError, setStorageError] = useState(initial.error)
  const [storageBlocked] = useState(Boolean(initial.error))
  function saveFinance(next: FinanceData) { setFinance(next); if (storageBlocked) return; try { persistFinance(next); setStorageError('') } catch { setStorageError('Não foi possível salvar os dados no navegador. Suas alterações podem ser perdidas ao sair.') } }
  return { finance, storageError, saveFinance }
}
