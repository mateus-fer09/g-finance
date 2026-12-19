import test from 'node:test'
import assert from 'node:assert/strict'
import { distribute } from '../src/utils/distributions.ts'
import { getOccurrences, fundBalance, validTransferHistory } from '../src/utils/finance.ts'
import { balanceThroughMonth, removeIncomeWithTransfers } from '../src/utils/financeOperations.ts'
import { loadFinance, financeKey, legacyKey, persistFinance } from '../src/services/financeStorage.ts'
import { distributionKey, loadDistributions } from '../src/services/distributionStorage.ts'

const empty = { entries: [], bills: [], transfers: [], cards: [], cardPurchases: [], invoicePayments: [], goals: [], goalTransfers: [] }
const deposit = (id, incomeId, destination, cents, date = '2026-01-01') => ({ id, incomeId, destination, kind: 'deposit', cents, date })

test('distribuição mantém centavos e soma total', () => {
  const categories = [5000, 1500, 1500, 2000].map(basisPoints => ({ name: 'x', basisPoints }))
  assert.deepEqual(distribute(100001, categories), [50001, 15000, 15000, 20000])
  assert.equal(distribute(1, categories).reduce((a,b) => a+b, 0), 1)
})
test('parcelas respeitam meses curtos e distribuem os centavos restantes', () => {
  const bill = { id:'bill', title:'Conta', kind:'installments', cents:100, firstDate:'2027-01-31', count:3, overrides:{}, payments:{} }
  const occurrences = ['2027-01','2027-02','2027-03'].map(month => getOccurrences([bill], month)[0])
  assert.deepEqual(occurrences.map(item => item.cents), [34,33,33])
  assert.deepEqual(occurrences.map(item => item.dueDate), ['2027-01-31','2027-02-28','2027-03-31'])
  assert.equal(getOccurrences([bill], '2027-04').length, 0)
})
test('saldo acumulado considera receitas, gastos e transferências até o mês', () => {
  const data = { ...empty, entries: [{ id:'i', type:'income', source:'Salário', date:'2026-01-01', cents:100000 },{id:'e',type:'expense',title:'Conta',description:'',date:'2026-02-01',cents:10000}], transfers: [deposit('t','i','reserve',15000), { id:'w', destination:'reserve',kind:'withdrawal',cents:5000,date:'2026-02-02' }] }
  assert.equal(balanceThroughMonth(data, '2026-01'),85000)
  assert.equal(balanceThroughMonth(data, '2026-02'),80000)
  assert.equal(fundBalance(data.transfers,'reserve','2026-02-28'),10000)
})
test('histórico impede resgates a descoberto mesmo em datas posteriores', () => {
  const transfers = [deposit('a','i','reserve',10000), {id:'w',destination:'reserve',kind:'withdrawal',cents:8000,date:'2026-02-01'}]
  assert.equal(validTransferHistory(transfers,'reserve'),true)
  assert.equal(validTransferHistory(transfers.slice(1),'reserve'),false)
})
test('exclusão de receita remove apenas aplicações vinculadas e bloqueia saldo negativo', () => {
  const data = { ...empty, entries: [{id:'i',type:'income',source:'Salário',date:'2026-01-01',cents:20000},{id:'other',type:'income',source:'Freelance',date:'2026-01-01',cents:10000}], transfers: [deposit('a','i','reserve',10000),deposit('b','i','savings',10000),deposit('c','other','reserve',10000)] }
  const result = removeIncomeWithTransfers(data,'i')
  assert.deepEqual(result.entries.map(e => e.id),['other'])
  assert.deepEqual(result.transfers.map(t => t.id),['c'])
  const withWithdrawal = {...data, transfers:[...data.transfers,{id:'w',destination:'reserve',kind:'withdrawal',cents:15000,date:'2026-02-01'}]}
  assert.equal(removeIncomeWithTransfers(withWithdrawal,'i'),null)
})
test('armazenamento lê dados anteriores e mantém formatos existentes', () => {
  const map = new Map(); globalThis.localStorage = { getItem: key => map.get(key) ?? null, setItem: (key,value) => map.set(key,value) }
  const original = [{id:'i',type:'income',source:'Salário',date:'2026-01-01',cents:100}]
  map.set(legacyKey,JSON.stringify(original)); assert.deepEqual(loadFinance().data,{...empty,entries:original})
  persistFinance({ ...empty, entries: original }); assert.deepEqual(JSON.parse(map.get(financeKey)).entries,original)
  map.set(distributionKey,JSON.stringify({activeId:'default',profiles:[{id:'default',name:'Equilíbrio',categories:[{name:'Reserva de Emergência',basisPoints:1500},{name:'Investimento/Poupança',basisPoints:1500},{name:'Despesas',basisPoints:7000}]}]}))
  assert.deepEqual(loadDistributions().settings.profiles[0].categories.map(category => category.destination),['reserve','savings','none'])
  map.set(financeKey,'{invalid'); assert.notEqual(loadFinance().error,'')
})
