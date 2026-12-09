import { create } from 'zustand'

interface BuildingState {
  enabled: boolean
  mode: 'all' | 'ols'
  toggleEnabled: () => void
  setMode: (m: 'all' | 'ols') => void
}

export const useBuildingStore = create<BuildingState>((set) => ({
  enabled: false,
  mode: 'all',
  toggleEnabled: () => set((s) => ({ enabled: !s.enabled })),
  setMode: (m) => set({ mode: m }),
}))
