import test from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, reportPeriod, shiftAnchor } from '../src/utils/reports.ts'
import { reportToCsv, reportToJson } from '../src/services/reportExport.ts'

const empty = () => ({ entries:[], bills:[], transfers:[], cards:[], cardPurchases:[], invoicePayments:[], goals:[], goalTransfers:[] })
function fixture() {
 return { ...empty(),
  entries:[{id:'income',type:'income',source:'Salário',date:'2027-02-02',cents:20000},{id:'cash',type:'expense',title:'=Mercado',description:'linha; "especial"',date:'2027-02-03',cents:3000},{id:'invoice',type:'expense',title:'Fatura',description:'Janeiro',date:'2027-02-12',cents:5000,invoiceId:'payment'}],
  cards:[{id:'card',name:'Meu cartão',limitCents:100000,closingDay:10,dueDay:20}],
  cardPurchases:[{id:'p1',cardId:'card',title:'Comida',description:'',category:'Alimentação',date:'2027-01-02',cents:6000,installments:[{cycle:'2027-01',closeDate:'2027-01-10',dueDate:'2027-01-20',cents:3000},{cycle:'2027-02',closeDate:'2027-02-10',dueDate:'2027-02-20',cents:3000}]},{id:'p2',cardId:'card',title:'Outra compra',description:'',date:'2027-01-05',cents:4000,installments:[{cycle:'2027-01',closeDate:'2027-01-10',dueDate:'2027-01-20',cents:2000},{cycle:'2027-02',closeDate:'2027-02-10',dueDate:'2027-02-20',cents:2000}]}],
  invoicePayments:[{id:'payment',cardId:'card',cycle:'2027-01',date:'2027-02-12',entryId:'invoice',cents:5000}],
  bills:[{id:'bill',title:'Aluguel',kind:'fixed',cents:4000,firstDate:'2027-02-15',count:1,overrides:{},payments:{}}],
  transfers:[{id:'transfer',destination:'reserve',kind:'deposit',date:'2027-02-04',cents:1000}],
  goals:[{id:'goal',name:'Viagem',targetCents:10000}],goalTransfers:[{id:'goal-transfer',goalId:'goal',kind:'withdrawal',date:'2027-02-05',cents:300}]
 }
}
test('filtros respeitam semana entre anos, meses curtos e navegação',()=>{
 assert.deepEqual(reportPeriod('week','2027-01-01'),{mode:'week',start:'2026-12-28',end:'2027-01-03'})
 assert.deepEqual(reportPeriod('month','2028-02-12'),{mode:'month',start:'2028-02-01',end:'2028-02-29'})
 assert.deepEqual(reportPeriod('year','2026-03-02'),{mode:'year',start:'2026-01-01',end:'2026-12-31'})
 assert.equal(shiftAnchor('month','2026-01-31',1),'2026-02-01')
})
test('gastos pagos por cartão são categorizados por parcela sem contagem dupla',()=>{
 const data=fixture(), result=buildReport(data,reportPeriod('month','2027-02-01'),'2027-02-18')
 assert.deepEqual(result.totals,{income:20000,expense:8000,result:12000,balance:11300,deposits:1000,withdrawals:300})
 assert.deepEqual(Object.fromEntries(result.categories.map(item=>[item.name,item.cents])),{'Sem categoria':5000,'Alimentação':3000})
 assert.deepEqual(Object.fromEntries(result.paymentMethods.map(item=>[item.name,item.cents])),{'Cartão de crédito':5000,'Saldo disponível':3000})
 assert.equal(result.invoiceDetails.reduce((sum,row)=>sum+row.cents,0),5000)
 assert.equal(result.commitments.length,3)
 assert.equal(result.commitments.reduce((sum,row)=>sum+row.cents,0),9000)
 assert.equal(result.commitments.every(row=>row.balanceImpact===0),true)
 assert.equal(result.rows.reduce((sum,row)=>sum+row.balanceImpact,0),11300)
 assert.equal(result.trend.find(point=>point.date==='2027-02-12').expense,5000)
})
test('compra e pagamento em meses diferentes aparecem sem duplicar gastos',()=>{
 const data=fixture(), jan=buildReport(data,reportPeriod('month','2027-01-01'),'2027-02-18')
 assert.equal(jan.rows.filter(row=>row.type==='Compra no cartão').length,2)
 assert.equal(jan.totals.expense,0)
 assert.equal(jan.rows.filter(row=>row.type==='Compra no cartão').every(row=>row.balanceImpact===0),true)
})
test('fatura inconsistente vai para sem categoria sem perder o total',()=>{
 const data=fixture(); data.cardPurchases=[]
 const report=buildReport(data,reportPeriod('month','2027-02-01'),'2027-02-18')
 assert.equal(report.categories.find(item=>item.name==='Sem categoria').cents,8000)
 assert.equal(report.invoiceDetails.length,0)
})
test('exportações contêm resumo, detalhes e compromissos, com proteção CSV',()=>{
 const report=buildReport(fixture(),reportPeriod('month','2027-02-01'),'2027-02-18')
 const csv=reportToCsv(report), json=JSON.parse(reportToJson(report))
 assert.ok(csv.startsWith('\ufeff')); assert.ok(csv.includes('"\'=Mercado"')); const risky = buildReport({ ...empty(), entries: [{ id:'risk',type:'expense',title:'  @SUM(1)',description:'',date:'2027-02-01',cents:100 }] }, reportPeriod('month','2027-02-01'),'2027-02-18'); assert.ok(reportToCsv(risky).includes("\"'  @SUM(1)\"")); assert.ok(csv.includes('"linha; ""especial"""'))
 assert.ok(csv.includes('"Detalhe de fatura"')); assert.ok(csv.includes('"Compromisso previsto"')); assert.ok(csv.includes('"Resumo por categoria"'))
 assert.equal(json.totaisEmCentavos.expense,8000); assert.equal(json.movimentacoes.length,report.rows.length); assert.equal(json.compromissosPrevistos.length,3)
})
test('período vazio mantém saldo anterior e estado de gráficos vazio',()=>{
 const data=fixture(); const report=buildReport(data,reportPeriod('month','2027-03-01'),'2027-03-01')
 assert.equal(report.rows.length,0); assert.equal(report.totals.balance,11300); assert.equal(report.totals.expense,0); assert.equal(report.categories.length,0)
})
