import { create } from 'zustand'
import { thresholdSide, type RunwayInput } from '@ols/geometry'
import { terrainElevations, type TerrainSamples } from '@/map/terrainCheck'
import type { RunwaySource } from '@/lib/airportRunway'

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
  /** Elevations are typed in the surface forms and shared by all of them. */
  setElevations: (z: { start?: number; end?: number; arp?: number }) => void
  setGeoidN: (n: number) => void
  /** True once `geoidN` belongs to the current threshold. */
  geoidReady: boolean
  /** Terrain heights at the runway and threshold; null until measured. */
  terrainSamples: TerrainSamples | null
  setTerrainSamples: (samples: TerrainSamples | null) => void
  /** Airport the runway points were loaded from; null once they are drawn, typed or from a file. */
  runwaySource: RunwaySource | null
  setRunwaySource: (source: RunwaySource | null) => void
}

const samePoint = (a?: { x: number; y: number }, b?: { x: number; y: number }) => a?.x === b?.x && a?.y === b?.y

/** Fill the elevations nobody has set with the terrain's, once its zero (geoid) is known. */
function withTerrain(s: Pick<LayerState, 'runwayInput' | 'terrainSamples' | 'geoidN' | 'geoidReady'>) {
  const r = s.runwayInput
  const t = r && s.terrainSamples && s.geoidReady
    ? terrainElevations(s.terrainSamples, s.geoidN, thresholdSide(r))
    : null
  if (!r || !t) return {}
  const keep = (v: number, measured: number) => (Number.isFinite(v) ? v : measured)
  return {
    runwayInput: {
      ...r,
      threshold: { ...r.threshold, z: keep(r.threshold.z, t.start) },
      runwayEndElevation: keep(r.runwayEndElevation, t.end),
      arpElevation: keep(r.arpElevation, t.arp),
    },
  }
}

export const useLayerStore = create<LayerState>()((set) => ({
  runwayInput: null,
  spatialReferenceWkid: 32618,  // default: UTM zone 18N
  geoidN: 0,
  geoidReady: false,
  terrainSamples: null,
  runwaySource: null,
  setRunwaySource: (runwaySource) => set({ runwaySource }),

  // Measurements belong to the points they were taken at: moving them discards them.
  setRunwayInput: (input) =>
    set((s) => {
      const prev = s.runwayInput
      const movedThreshold = !samePoint(prev?.threshold, input.threshold)
      const moved = movedThreshold
        || !samePoint(prev?.centerlineStart, input.centerlineStart)
        || !samePoint(prev?.centerlineEnd, input.centerlineEnd)
      const next = {
        runwayInput: input,
        terrainSamples: moved ? null : s.terrainSamples,
        geoidReady: movedThreshold ? false : s.geoidReady,
        runwaySource: moved ? null : s.runwaySource,
      }
      return { ...next, ...withTerrain({ ...next, geoidN: s.geoidN }) }
    }),
  setSpatialReferenceWkid: (wkid) => set({ spatialReferenceWkid: wkid }),
  clearRunway: () => set({ runwayInput: null, runwaySource: null }),
  setElevations: ({ start, end, arp }) =>
    set(({ runwayInput: r }) =>
      r
        ? {
            runwayInput: {
              ...r,
              threshold: { ...r.threshold, z: start ?? r.threshold.z },
              runwayEndElevation: end ?? r.runwayEndElevation,
              arpElevation: arp ?? r.arpElevation,
            },
          }
        : {},
    ),
  setGeoidN: (geoidN) => set((s) => ({ geoidN, geoidReady: true, ...withTerrain({ ...s, geoidN, geoidReady: true }) })),
  setTerrainSamples: (terrainSamples) => set((s) => ({ terrainSamples, ...withTerrain({ ...s, terrainSamples }) })),
}))
