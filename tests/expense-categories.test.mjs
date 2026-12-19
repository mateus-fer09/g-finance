import test from 'node:test'
import assert from 'node:assert/strict'
import { defaultExpenseCategories, findCategory, normalizeCategory } from '../src/utils/expenseCategories.ts'
import { isEntry } from '../src/utils/finance.ts'
import { isPurchase } from '../src/utils/cardsGoalsValidation.ts'
import { loadFinance, persistFinance } from '../src/services/financeStorage.ts'

test('categorias iniciais são sete e duplicatas ignoram caixa e espaços', () => {
 assert.equal(defaultExpenseCategories.length,7)
 assert.equal(normalizeCategory('  Animais   de  estimação  '),'Animais de estimação')
 assert.equal(findCategory(defaultExpenseCategories,'  ALIMENTAÇÃO '),'Alimentação')
 assert.equal(findCategory(defaultExpenseCategories,'Animais'),undefined)
})
test('categorias de gastos, compras e opções personalizadas sobrevivem ao armazenamento', () => {
 const map = new Map(); globalThis.localStorage = { getItem: key => map.get(key) ?? null, setItem: (key,value) => map.set(key,value) }
 const entry={id:'e',type:'expense',title:'Mercado',description:'',date:'2026-01-01',cents:100,category:'Alimentação'}
 const purchase={id:'p',cardId:'c',title:'Veterinário',description:'',date:'2026-01-01',cents:200,category:'Animais',installments:[{cycle:'2026-01',closeDate:'2026-01-10',dueDate:'2026-01-20',cents:200}]}
 assert.equal(isEntry(entry),true); assert.equal(isPurchase(purchase),true)
 assert.equal(isEntry({...entry,category:undefined}),true); assert.equal(isPurchase({...purchase,category:undefined}),true)
 const data={entries:[entry],bills:[],transfers:[],cards:[],cardPurchases:[purchase],invoicePayments:[],goals:[],goalTransfers:[],customExpenseCategories:['Animais']}
 persistFinance(data); assert.deepEqual(loadFinance().data,data)
})
