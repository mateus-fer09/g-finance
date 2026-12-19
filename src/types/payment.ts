export type PaymentChoice = { method: 'balance' | 'card'; cardId: string; installments: string }
export const defaultPayment: PaymentChoice = { method: 'balance', cardId: '', installments: '1' }
