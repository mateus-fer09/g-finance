export type DistributionCategory = { name: string; basisPoints: number; destination?: 'reserve' | 'savings' | 'none' }
export type DistributionProfile = { id: string; name: string; categories: DistributionCategory[] }
export type DistributionSettings = { profiles: DistributionProfile[]; activeId: string }
