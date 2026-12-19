export type ReportPeriod = { start: string; end: string; mode: 'week' | 'month' | 'year' }
export type ReportRow = { id: string; date: string; type: string; title: string; description: string; category: string; method: string; cents: number; balanceImpact: number; status: string }
export type ReportAmount = { name: string; cents: number }
export type ReportTrend = { date: string; label: string; income: number; expense: number }
export type FinanceReport = { period: ReportPeriod; totals: { income: number; expense: number; result: number; balance: number; deposits: number; withdrawals: number }; categories: ReportAmount[]; paymentMethods: ReportAmount[]; trend: ReportTrend[]; rows: ReportRow[]; commitments: ReportRow[]; invoiceDetails: ReportRow[] }
