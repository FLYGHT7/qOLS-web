import { create } from 'zustand'
import type { SurfaceFeature } from '@/geometry/types'
import type { SurfaceType } from '@/types/surfaces'

interface SurfaceState {
  activeSurface: SurfaceType
  results: Partial<Record<SurfaceType, SurfaceFeature[]>>
  visibility: Partial<Record<SurfaceType, boolean>>
  calculating: boolean

  setActiveSurface: (type: SurfaceType) => void
  setResults: (type: SurfaceType, features: SurfaceFeature[]) => void
  clearResults: (type?: SurfaceType) => void
  toggleVisibility: (type: SurfaceType) => void
  setCalculating: (v: boolean) => void
}

export const useSurfaceStore = create<SurfaceState>()((set) => ({
  activeSurface: 'approach',
  results: {},
  visibility: {},
  calculating: false,

  setActiveSurface: (type) => set({ activeSurface: type }),

  setResults: (type, features) =>
    set((s) => ({ results: { ...s.results, [type]: features } })),

  clearResults: (type) =>
    set((s) => {
      if (!type) return { results: {}, visibility: {} }
      const nextR = { ...s.results }
      const nextV = { ...s.visibility }
      delete nextR[type]
      delete nextV[type]
      return { results: nextR, visibility: nextV }
    }),

  toggleVisibility: (type) =>
    set((s) => ({ visibility: { ...s.visibility, [type]: !(s.visibility[type] ?? true) } })),

  setCalculating: (v) => set({ calculating: v }),
}))
