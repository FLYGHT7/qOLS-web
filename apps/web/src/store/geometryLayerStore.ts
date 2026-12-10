import { create } from 'zustand'

export interface RunwayFeature {
  id: string
  name: string
  start: { lng: number; lat: number }
  end: { lng: number; lat: number }
}

export interface ThresholdFeature {
  id: string
  name: string
  position: { lng: number; lat: number }
}

interface GeometryLayerState {
  runways: RunwayFeature[]
  thresholds: ThresholdFeature[]
  selectedRunwayId: string | null
  selectedThresholdId: string | null

  addRunway: (f: Omit<RunwayFeature, 'id'>) => string
  addThreshold: (f: Omit<ThresholdFeature, 'id'>) => string
  removeRunway: (id: string) => void
  removeThreshold: (id: string) => void
  selectRunway: (id: string | null) => void
  selectThreshold: (id: string | null) => void
  reset: () => void
}

let _nextId = 1
const uid = () => String(_nextId++)

export const useGeometryLayerStore = create<GeometryLayerState>()((set) => ({
  runways: [],
  thresholds: [],
  selectedRunwayId: null,
  selectedThresholdId: null,

  addRunway: (f) => {
    const id = uid()
    set((s) => ({ runways: [...s.runways, { ...f, id }], selectedRunwayId: id }))
    return id
  },

  addThreshold: (f) => {
    const id = uid()
    set((s) => ({ thresholds: [...s.thresholds, { ...f, id }], selectedThresholdId: id }))
    return id
  },

  removeRunway: (id) => {
    set((s) => ({
      runways: s.runways.filter((r) => r.id !== id),
      selectedRunwayId: s.selectedRunwayId === id
        ? (s.runways.find((r) => r.id !== id)?.id ?? null)
        : s.selectedRunwayId,
    }))
  },

  removeThreshold: (id) => {
    set((s) => ({
      thresholds: s.thresholds.filter((t) => t.id !== id),
      selectedThresholdId: s.selectedThresholdId === id
        ? (s.thresholds.find((t) => t.id !== id)?.id ?? null)
        : s.selectedThresholdId,
    }))
  },

  selectRunway: (id) => set({ selectedRunwayId: id }),
  selectThreshold: (id) => set({ selectedThresholdId: id }),
  reset: () => set({ runways: [], thresholds: [], selectedRunwayId: null, selectedThresholdId: null }),
}))
