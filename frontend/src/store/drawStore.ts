import { create } from 'zustand'

export type DrawMode = 'none' | 'runway-start' | 'runway-end' | 'threshold'

interface DrawState {
  mode: DrawMode
  /** First click stored while waiting for second click to complete a runway */
  pendingStart: { lng: number; lat: number } | null

  setMode: (m: DrawMode) => void
  setPendingStart: (p: { lng: number; lat: number } | null) => void
}

export const useDrawStore = create<DrawState>()((set) => ({
  mode: 'none',
  pendingStart: null,
  setMode: (m) => set({ mode: m }),
  setPendingStart: (p) => set({ pendingStart: p }),
}))
