import { create } from 'zustand'
import type { SurfaceFeature } from '@ols/geometry'
import type { SurfaceType } from '@/types/surfaces'
import { postCalculate } from '@/api/calculate'
import type { PenetrationSummary } from '@/map/penetration'
import { layersOf, nextLayerId, type LayerId, type Meta, type Results } from '@/lib/layers'

interface SurfaceState {
  activeSurface: SurfaceType
  results: Results
  meta: Meta
  /** Terrain above each result, filled in by the map. */
  penetration: Partial<Record<LayerId, PenetrationSummary>>
  visibility: Partial<Record<LayerId, boolean>>
  pending: Partial<Record<SurfaceType, boolean>>
  /** Message of the last failed calculation, shown next to its form. */
  errors: Partial<Record<SurfaceType, string>>
  /** Description given to the next results (classification, code, direction). */
  note: string
  /** The next calculation is kept next to the existing results instead of updating the latest. */
  addNext: boolean

  setActiveSurface: (type: SurfaceType) => void
  setNote: (note: string) => void
  requestNewLayer: () => void
  setResults: (id: LayerId, features: SurfaceFeature[], note?: string, params?: unknown) => void
  /** Remove one result, or everything. */
  clearResults: (id?: LayerId) => void
  clearSurface: (type: SurfaceType) => void
  toggleVisibility: (id: LayerId) => void
  setSurfaceVisibility: (type: SurfaceType, visible: boolean) => void
  calculate: (type: SurfaceType, params: unknown) => Promise<void>
}

function without<T extends object>(record: T, keys: string[]): T {
  const next = { ...record } as Record<string, unknown>
  for (const k of keys) delete next[k]
  return next as T
}

const remove = (s: SurfaceState, ids: LayerId[]) => ({
  results: without(s.results, ids),
  meta: without(s.meta, ids),
  visibility: without(s.visibility, ids),
})

export const useSurfaceStore = create<SurfaceState>()((set, get) => ({
  activeSurface: 'approach',
  results: {},
  meta: {},
  penetration: {},
  visibility: {},
  pending: {},
  errors: {},
  note: '',
  addNext: false,

  setActiveSurface: (type) => set({ activeSurface: type }),
  setNote: (note) => set({ note }),
  requestNewLayer: () => set({ addNext: true }),

  setResults: (id, features, note = '', params = null) =>
    set((s) => ({ results: { ...s.results, [id]: features }, meta: { ...s.meta, [id]: { note, params } } })),

  clearResults: (id) =>
    set((s) => {
      if (!id) return { results: {}, meta: {}, visibility: {}, errors: {} }
      return { ...remove(s, [id]), errors: without(s.errors, [id]) }
    }),

  clearSurface: (type) =>
    set((s) => ({ ...remove(s, layersOf(s.results, type)), errors: without(s.errors, [type]) })),

  toggleVisibility: (id) =>
    set((s) => ({ visibility: { ...s.visibility, [id]: !(s.visibility[id] ?? true) } })),

  setSurfaceVisibility: (type, visible) =>
    set((s) => ({
      visibility: { ...s.visibility, ...Object.fromEntries(layersOf(s.results, type).map((id) => [id, visible])) },
    })),

  calculate: async (type, params) => {
    const { addNext, note } = get()
    set((s) => ({ addNext: false, errors: without(s.errors, [type]), pending: { ...s.pending, [type]: true } }))
    try {
      const features = await postCalculate(type, params)
      set((s) => {
        const id = addNext ? nextLayerId(s.results, type) : (layersOf(s.results, type).at(-1) ?? type)
        return {
          results: { ...s.results, [id]: features },
          meta: { ...s.meta, [id]: { note, params } },
          visibility: { ...s.visibility, [id]: true },
        }
      })
    } catch (err) {
      console.error(`${type} calculation failed:`, err)
      const message = err instanceof Error ? err.message : String(err)
      set((s) => ({ errors: { ...s.errors, [type]: message } }))
    } finally {
      set((s) => ({ pending: { ...s.pending, [type]: false } }))
    }
  },
}))
