import type { FinanceData } from '../types/finance'
import type { DistributionSettings } from '../types/distributions'

/** A portable copy of the data currently displayed by the application. */
export function exportAccountData(finance: FinanceData, distributions: DistributionSettings) {
  const contents = JSON.stringify({ format: 'g-finance-export', version: 1, exportedAt: new Date().toISOString(), finance, distributions }, null, 2)
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `g-finance-${new Date().toISOString().slice(0, 10)}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
