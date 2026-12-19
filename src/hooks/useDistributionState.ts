import { useState } from 'react'
import type { DistributionSettings } from '../types/distributions'
import { loadDistributions, persistDistributions } from '../services/distributionStorage'
export function useDistributionState() {
  const [initial] = useState(loadDistributions)
  const [distributionSettings, setDistributionSettings] = useState(initial.settings)
  const [distributionError, setDistributionError] = useState(initial.error)
  const [distributionBlocked] = useState(Boolean(initial.error))
  function saveDistributions(next: DistributionSettings) { setDistributionSettings(next); if (distributionBlocked) return; try { persistDistributions(next); setDistributionError('') } catch { setDistributionError('Não foi possível salvar os perfis no navegador. Suas alterações podem ser perdidas ao sair.') } }
  return { distributionSettings, distributionError, saveDistributions }
}
