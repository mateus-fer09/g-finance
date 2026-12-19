import type { DistributionSettings } from '../types/distributions'
import { useCloud } from '../services/cloud'
export function useDistributionState() {
  const cloud = useCloud()
  return { distributionSettings: cloud.distributions, distributionError: '', saveDistributions: (next: DistributionSettings) => cloud.save('distributions', next) }
}
