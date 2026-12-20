import type { IncomeSource } from './finance'
export type Screen = 'dashboard' | 'receitas' | 'movimentacoes' | 'distribuicoes' | 'contas' | 'reserva' | 'poupanca' | 'cartoes' | 'metas' | 'relatorios' | 'configuracoes' | 'chat'
export type Draft = { type: 'income' | 'expense'; source: IncomeSource; title: string; description: string; category: string; date: string; amount: string; payment: import('./payment').PaymentChoice }
