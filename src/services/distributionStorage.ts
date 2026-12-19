import type { DistributionSettings } from '../types/distributions'
import { defaultSettings, validProfile } from '../utils/distributions.ts'
export const distributionKey = 'g-finance.distributions.v1'
export function loadDistributions(): { settings: DistributionSettings; error: string } {
  try {
    const raw = localStorage.getItem(distributionKey)
    if (!raw) return { settings: defaultSettings, error: '' }
    const settings = JSON.parse(raw) as DistributionSettings
    if (!settings || !Array.isArray(settings.profiles) || !settings.profiles.length || !settings.profiles.every(validProfile) || new Set(settings.profiles.map(profile => profile.id)).size !== settings.profiles.length || !settings.profiles.some(profile => profile.id === settings.activeId)) throw new Error('invalid settings')
    settings.profiles = settings.profiles.map(profile => profile.id !== 'default' ? profile : { ...profile, categories: profile.categories.map(category => ({ ...category, destination: category.destination ?? (category.name === 'Reserva de Emergência' ? 'reserve' : category.name === 'Investimento/Poupança' ? 'savings' : 'none') })) })
    return { settings, error: '' }
  } catch { return { settings: defaultSettings, error: 'Não foi possível ler os perfis salvos. Eles não serão substituídos automaticamente.' } }
}

export function persistDistributions(settings: DistributionSettings) { localStorage.setItem(distributionKey, JSON.stringify(settings)) }
