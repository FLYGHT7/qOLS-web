import { create } from 'zustand'
import type { RunwayInput } from '@ols/geometry'

interface LayerState {
  /** Parsed runway data from GeoJSON upload. Null until a file is loaded. */
  runwayInput: RunwayInput | null
  /** WKID of the projected CRS used for all geometry (e.g. 32618 for UTM 18N). */
  spatialReferenceWkid: number
  /**
   * EGM96 geoid undulation N (m) at the runway: ellipsoidal height = AMSL + N.
   * OLS heights are AMSL; the 3D map works in ellipsoidal heights. 0 until fetched.
   */
  geoidN: number
  setRunwayInput: (input: RunwayInput) => void
  setSpatialReferenceWkid: (wkid: number) => void
  clearRunway: () => void
  setGeoidN: (n: number) => void
}

export const useLayerStore = create<LayerState>()((set) => ({
  runwayInput: null,
  spatialReferenceWkid: 32618,  // default: UTM zone 18N
  geoidN: 0,

  setRunwayInput: (input) => set({ runwayInput: input }),
  setSpatialReferenceWkid: (wkid) => set({ spatialReferenceWkid: wkid }),
  clearRunway: () => set({ runwayInput: null }),
  setGeoidN: (geoidN) => set({ geoidN }),
}))
