import type { FinanceData } from '../types/finance'
import type { FinanceReport, ReportAmount, ReportPeriod, ReportRow, ReportTrend } from '../types/reports'
import { destinationLabel, getOccurrences, status } from './finance.ts'

function dateOf(value: string) { const [y,m,d] = value.split('-').map(Number); return new Date(y,m-1,d ?? 1,12) }
function iso(date: Date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}` }
function shiftDays(value: string, days: number) { const date = dateOf(value); date.setDate(date.getDate()+days); return iso(date) }
export function reportPeriod(mode: ReportPeriod['mode'], anchor: string): ReportPeriod {
 const day = anchor.slice(0,10)
 if (mode === 'week') { const date = dateOf(day); const offset = (date.getDay()+6)%7; const start = shiftDays(day,-offset); return { mode, start, end: shiftDays(start,6) } }
 if (mode === 'year') return { mode, start: `${day.slice(0,4)}-01-01`, end: `${day.slice(0,4)}-12-31` }
 const date = dateOf(`${day.slice(0,7)}-01`); date.setMonth(date.getMonth()+1); date.setDate(0); return { mode, start: `${day.slice(0,7)}-01`, end: iso(date) }
}
export function shiftAnchor(mode: ReportPeriod['mode'], anchor: string, amount: number) { const date = dateOf(anchor); if (mode === 'week') date.setDate(date.getDate()+7*amount); else if (mode === 'month') { date.setDate(1); date.setMonth(date.getMonth()+amount) } else { date.setDate(1); date.setFullYear(date.getFullYear()+amount) } return iso(date) }
function add(map: Map<string,number>, name: string, cents: number) { map.set(name,(map.get(name) ?? 0)+cents) }
function amounts(map: Map<string,number>): ReportAmount[] { return [...map].map(([name,cents])=>({name,cents})).sort((a,b)=>b.cents-a.cents || a.name.localeCompare(b.name,'pt-BR')) }
function datesFor(period: ReportPeriod) { const dates: string[] = []; for (let date=period.start; date<=period.end; date=shiftDays(date,1)) dates.push(date); return dates }
function within(date: string, period: ReportPeriod) { return date >= period.start && date <= period.end }
export function buildReport(data: FinanceData, period: ReportPeriod, today: string): FinanceReport {
 const categories = new Map<string,number>(), methods = new Map<string,number>()
 const invoiceDetails: ReportRow[] = []
 const rows: ReportRow[] = []
 let income=0,expense=0,deposits=0,withdrawals=0
 const entryRows: ReportRow[] = data.entries.filter(e=>within(e.date,period)).map(entry=>{
  if (entry.type === 'income') { income+=entry.cents; return { id:entry.id,date:entry.date,type:'Receita',title:entry.source,description:'',category:'',method:'',cents:entry.cents,balanceImpact:entry.cents,status:'Realizado' } }
  expense+=entry.cents
  const invoice = entry.invoiceId ? data.invoicePayments.find(p=>p.id===entry.invoiceId) : undefined
  if (entry.invoiceId) {
   add(methods,'Cartão de crédito',entry.cents)
   const items = invoice ? data.cardPurchases.filter(p=>p.cardId===invoice.cardId).flatMap(p=>p.installments.filter(i=>i.cycle===invoice.cycle).map(i=>({purchase:p,installment:i}))) : []
   const matched = items.length > 0 && items.reduce((sum,item)=>sum+item.installment.cents,0)===entry.cents
   if (matched) { for (const {purchase,installment} of items) { const category=purchase.category || 'Sem categoria'; add(categories,category,installment.cents); invoiceDetails.push({id:`${entry.id}-${purchase.id}-${installment.cycle}`,date:entry.date,type:'Detalhe de fatura',title:purchase.title,description:`Parcela da fatura ${invoice!.cycle}`,category,method:'Cartão de crédito',cents:installment.cents,balanceImpact:0,status:'Detalhe'}) } }
   else add(categories,'Sem categoria',entry.cents)
   return {id:entry.id,date:entry.date,type:'Pagamento de fatura',title:entry.title,description:entry.description,category:matched?'Diversas':'Sem categoria',method:'Cartão de crédito',cents:entry.cents,balanceImpact:-entry.cents,status:'Realizado'}
  }
  add(categories,entry.category || 'Sem categoria',entry.cents); add(methods,'Saldo disponível',entry.cents)
  return {id:entry.id,date:entry.date,type:'Gasto',title:entry.title,description:entry.description,category:entry.category || 'Sem categoria',method:'Saldo disponível',cents:entry.cents,balanceImpact:-entry.cents,status:'Realizado'}
 })
 rows.push(...entryRows)
 for (const purchase of data.cardPurchases.filter(p=>within(p.date,period))) rows.push({id:purchase.id,date:purchase.date,type:'Compra no cartão',title:purchase.title,description:purchase.description,category:purchase.category || 'Sem categoria',method:data.cards.find(c=>c.id===purchase.cardId)?.name ?? 'Cartão de crédito',cents:purchase.cents,balanceImpact:0,status:'Informativo'})
 for (const transfer of data.transfers.filter(t=>within(t.date,period))) { const deposit=transfer.kind==='deposit'; if(deposit)deposits+=transfer.cents;else withdrawals+=transfer.cents; rows.push({id:transfer.id,date:transfer.date,type:deposit?'Aplicação':'Resgate',title:destinationLabel[transfer.destination],description:transfer.incomeId?'Vinculada a receita':'Manual',category:'',method:'Transferência',cents:transfer.cents,balanceImpact:deposit?-transfer.cents:transfer.cents,status:'Realizado'}) }
 for (const transfer of data.goalTransfers.filter(t=>within(t.date,period))) { const deposit=transfer.kind==='deposit'; if(deposit)deposits+=transfer.cents;else withdrawals+=transfer.cents; rows.push({id:transfer.id,date:transfer.date,type:deposit?'Aplicação em meta':'Resgate de meta',title:data.goals.find(g=>g.id===transfer.goalId)?.name ?? 'Meta',description:'',category:'',method:'Transferência',cents:transfer.cents,balanceImpact:deposit?-transfer.cents:transfer.cents,status:'Realizado'}) }
 const commitments: ReportRow[]=[]
 let m=period.start.slice(0,7); const last=period.end.slice(0,7)
 while(m<=last) { for(const item of getOccurrences(data.bills,m)) if(!item.payment && within(item.dueDate,period)) commitments.push({id:`bill-${item.bill.id}-${m}`,date:item.dueDate,type:'Conta pendente',title:item.title,description:item.bill.kind==='installments'?`Parcela ${item.index+1}/${item.bill.count}`:item.bill.kind==='fixed'?'Conta fixa':'À vista',category:'Sem categoria',method:'',cents:item.cents,balanceImpact:0,status:status(item,today)}); const date=dateOf(`${m}-01`); date.setMonth(date.getMonth()+1); m=iso(date).slice(0,7) }
 for(const purchase of data.cardPurchases) for(const [index,item] of purchase.installments.entries()) if(within(item.dueDate,period) && !data.invoicePayments.some(payment=>payment.cardId===purchase.cardId && payment.cycle===item.cycle)) commitments.push({id:`installment-${purchase.id}-${index}`,date:item.dueDate,type:'Parcela de cartão pendente',title:purchase.title,description:`Parcela ${index+1}/${purchase.installments.length}`,category:purchase.category || 'Sem categoria',method:data.cards.find(card=>card.id===purchase.cardId)?.name ?? 'Cartão de crédito',cents:item.cents,balanceImpact:0,status:item.dueDate<today?'Atrasada':item.dueDate===today?'Vence hoje':'Em aberto'})
 const balance = data.entries.filter(e=>e.date<=period.end).reduce((sum,e)=>sum+(e.type==='income'?e.cents:-e.cents),0) - data.transfers.filter(t=>t.date<=period.end).reduce((sum,t)=>sum+(t.kind==='deposit'?t.cents:-t.cents),0) - data.goalTransfers.filter(t=>t.date<=period.end).reduce((sum,t)=>sum+(t.kind==='deposit'?t.cents:-t.cents),0)
 const trend: ReportTrend[] = period.mode === 'year' ? Array.from({length:12},(_,i)=>{const key=`${period.start.slice(0,4)}-${String(i+1).padStart(2,'0')}`;return {date:key,label:['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'][i],income:0,expense:0}}) : datesFor(period).map(date=>({date,label:date.slice(8,10)+'/'+date.slice(5,7),income:0,expense:0}))
 for(const row of entryRows) { const key=period.mode==='year'?row.date.slice(0,7):row.date; const point=trend.find(t=>t.date===key); if(point) { if(row.type==='Receita')point.income+=row.cents;else point.expense+=row.cents } }
 const sort=(a: ReportRow,b: ReportRow)=>b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'pt-BR')
 return {period,totals:{income,expense,result:income-expense,balance,deposits,withdrawals},categories:amounts(categories),paymentMethods:amounts(methods),trend,rows:rows.sort(sort),commitments:commitments.sort(sort),invoiceDetails:invoiceDetails.sort(sort)}
}
