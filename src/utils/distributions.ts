import type { DistributionCategory, DistributionProfile, DistributionSettings } from '../types/distributions'
export const defaultSettings: DistributionSettings = { activeId: 'default', profiles: [{ id: 'default', name: 'Equilíbrio', categories: [{ name: 'Despesas', basisPoints: 5000 }, { name: 'Reserva de Emergência', basisPoints: 1500, destination: 'reserve' }, { name: 'Investimento/Poupança', basisPoints: 1500, destination: 'savings' }, { name: 'Lazer/pessoal', basisPoints: 2000 }] }] }
export function validProfile(value: unknown): value is DistributionProfile {
  if (!value || typeof value !== 'object') return false
  const profile = value as DistributionProfile
  return typeof profile.id === 'string' && !!profile.id && typeof profile.name === 'string' && !!profile.name.trim() && Array.isArray(profile.categories) && profile.categories.length > 0 && profile.categories.length <= 12 && profile.categories.every(category => category && typeof category.name === 'string' && !!category.name.trim() && Number.isInteger(category.basisPoints) && category.basisPoints >= 0 && category.basisPoints <= 10000 && (category.destination === undefined || ['reserve', 'savings', 'none'].includes(category.destination))) && profile.categories.reduce((total, category) => total + category.basisPoints, 0) === 10000
}

export function distribute(cents: number, categories: DistributionCategory[]) {
  const parts = categories.map(({ basisPoints }, index) => { const product = BigInt(cents) * BigInt(basisPoints); return { index, value: Number(product / 10000n), remainder: Number(product % 10000n) } })
  let remaining = cents - parts.reduce((sum, part) => sum + part.value, 0)
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index)) { if (remaining <= 0) break; part.value++; remaining-- }
  return parts.map(part => part.value)
}
export function formatPercent(basisPoints: number) { return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(basisPoints / 100) }
