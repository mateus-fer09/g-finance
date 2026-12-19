import test from 'node:test'
import assert from 'node:assert/strict'
import { exportAccountData } from '../src/services/accountExport.ts'

test('exportação inclui dados financeiros e perfis sem alterar os dados originais', async () => {
  const finance = { entries: [{ id: 'entry-1' }], bills: [], transfers: [], cards: [], cardPurchases: [], invoicePayments: [], goals: [], goalTransfers: [] }
  const distributions = { activeId: 'default', profiles: [{ id: 'default' }] }
  let blob
  let download
  const originalDocument = globalThis.document
  const originalCreate = URL.createObjectURL
  const originalRevoke = URL.revokeObjectURL
  try {
    URL.createObjectURL = value => { blob = value; return 'blob:test' }
    URL.revokeObjectURL = () => {}
    globalThis.document = { createElement: () => ({ click() { download = this.download } }) }
    exportAccountData(finance, distributions)
    const exported = JSON.parse(await blob.text())
    assert.equal(exported.format, 'g-finance-export')
    assert.equal(exported.version, 1)
    assert.deepEqual(exported.finance, finance)
    assert.deepEqual(exported.distributions, distributions)
    assert.match(download, /^g-finance-\d{4}-\d{2}-\d{2}\.json$/)
  } finally {
    globalThis.document = originalDocument
    URL.createObjectURL = originalCreate
    URL.revokeObjectURL = originalRevoke
  }
})
