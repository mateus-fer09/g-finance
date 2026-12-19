export const defaultExpenseCategories = ['Alimentação', 'Moradia', 'Transporte', 'Saúde', 'Educação', 'Lazer', 'Outros']
export function normalizeCategory(name: string) { return name.trim().replace(/\s+/g, ' ') }
export function findCategory(categories: string[], name: string) { const normalized = normalizeCategory(name).toLocaleLowerCase('pt-BR'); return categories.find(category => normalizeCategory(category).toLocaleLowerCase('pt-BR') === normalized) }
