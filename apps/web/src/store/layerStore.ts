import { create } from 'zustand'
import type { RunwayInput } from '@/geometry/types'

interface LayerState {
  /** Parsed runway data from GeoJSON upload. Null until a file is loaded. */
  runwayInput: RunwayInput | null
  /** WKID of the projected CRS used for all geometry (e.g. 32618 for UTM 18N). */
  spatialReferenceWkid: number
  setRunwayInput: (input: RunwayInput) => void
  setSpatialReferenceWkid: (wkid: number) => void
  clearRunway: () => void
}

export const useLayerStore = create<LayerState>()((set) => ({
  runwayInput: null,
  spatialReferenceWkid: 32618,  // default: UTM zone 18N

  setRunwayInput: (input) => set({ runwayInput: input }),
  setSpatialReferenceWkid: (wkid) => set({ spatialReferenceWkid: wkid }),
  clearRunway: () => set({ runwayInput: null }),
}))
