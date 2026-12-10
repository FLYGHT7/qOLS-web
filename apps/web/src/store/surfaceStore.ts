import { create } from 'zustand'
import type { SurfaceFeature } from '@ols/geometry'
import type { SurfaceType } from '@/types/surfaces'
import { postCalculate } from '@/api/calculate'

interface SurfaceState {
  activeSurface: SurfaceType
  results: Partial<Record<SurfaceType, SurfaceFeature[]>>
  visibility: Partial<Record<SurfaceType, boolean>>
  pending: Partial<Record<SurfaceType, boolean>>
  /** Message of the last failed calculation, shown next to its form. */
  errors: Partial<Record<SurfaceType, string>>

  setActiveSurface: (type: SurfaceType) => void
  setResults: (type: SurfaceType, features: SurfaceFeature[]) => void
  clearResults: (type?: SurfaceType) => void
  toggleVisibility: (type: SurfaceType) => void
  calculate: (type: SurfaceType, params: unknown) => Promise<void>
}

export const useSurfaceStore = create<SurfaceState>()((set) => ({
  activeSurface: 'approach',
  results: {},
  visibility: {},
  pending: {},
  errors: {},

  setActiveSurface: (type) => set({ activeSurface: type }),

  setResults: (type, features) =>
    set((s) => ({ results: { ...s.results, [type]: features } })),

  clearResults: (type) =>
    set((s) => {
      if (!type) return { results: {}, visibility: {}, errors: {} }
      const nextR = { ...s.results }
      const nextV = { ...s.visibility }
      delete nextR[type]
      delete nextV[type]
      const nextE = { ...s.errors }
      delete nextE[type]
      return { results: nextR, visibility: nextV, errors: nextE }
    }),

  toggleVisibility: (type) =>
    set((s) => ({ visibility: { ...s.visibility, [type]: !(s.visibility[type] ?? true) } })),

  calculate: async (type, params) => {
    set((s) => {
      const errors = { ...s.errors }
      delete errors[type]
      return { errors, pending: { ...s.pending, [type]: true } }
    })
    try {
      const features = await postCalculate(type, params)
      set((s) => ({
        results: { ...s.results, [type]: features },
        visibility: { ...s.visibility, [type]: true },
      }))
    } catch (err) {
      console.error(`${type} calculation failed:`, err)
      const message = err instanceof Error ? err.message : String(err)
      set((s) => ({ errors: { ...s.errors, [type]: message } }))
    } finally {
      set((s) => ({ pending: { ...s.pending, [type]: false } }))
    }
  },
}))
