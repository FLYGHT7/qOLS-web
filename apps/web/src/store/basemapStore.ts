import { create } from 'zustand'

export type BasemapId = 'streets' | 'topo' | 'satellite'

export const BASEMAP_LABELS: Record<BasemapId, string> = {
  streets:   'Streets',
  topo:      'Topo',
  satellite: 'Satellite',
}

/**
 * Free basemaps that need no API key, chosen for an open-source project. Each one requires its
 * credit to stay visible on the map (the Cesium credit container must not be hidden).
 * - streets: OSM Foundation tiles (ODbL data). Fair-use policy: no heavy or bulk use; browsers send
 *   the Referer it requires. Heavy traffic → self-host (see docs/architecture/map-performance.md).
 * - topo: OpenTopoMap (CC-BY-SA style, OSM + SRTM data), volunteer servers, fair use, max zoom 17.
 * - satellite: EOX Sentinel-2 cloudless 2024 (10 m). Licence CC BY-NC-SA 4.0: free for
 *   NON-COMMERCIAL use only; commercial use needs an EOX licence. The 2016 layer
 *   (`s2cloudless_3857`) is CC BY 4.0 if commercial use is ever needed.
 */
export const BASEMAP_TILE_URLS: Record<BasemapId, { url: string; subdomains?: string[]; maximumLevel: number; credit: string }> = {
  streets: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    maximumLevel: 19,
    credit: '© OpenStreetMap contributors',
  },
  topo: {
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    subdomains: ['a', 'b', 'c'],
    maximumLevel: 17,
    credit: 'Map data © OpenStreetMap contributors, SRTM | Map style © OpenTopoMap (CC-BY-SA)',
  },
  satellite: {
    url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg',
    maximumLevel: 15,
    credit: 'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2024)',
  },
}

export type ProjectionId = 'mercator' | 'globe'

interface BasemapStore {
  basemap: BasemapId
  projection: ProjectionId
  /** Terrain vertical exaggeration (1 = true scale). */
  verticalExaggeration: number
  /** Red patches where the terrain is higher than a surface. */
  showTerrainAbove: boolean
  /** Surface heights written on the map. */
  showHeights: boolean
  /** Share of each surface's own fill opacity (0–1). */
  surfaceOpacity: number
  setDisplay: (d: Partial<Pick<BasemapStore, 'showTerrainAbove' | 'showHeights' | 'surfaceOpacity'>>) => void
  setBasemap: (b: BasemapId) => void
  setProjection: (p: ProjectionId) => void
  /** Cycle 1× → 2× → 3× → 1×. */
  cycleVerticalExaggeration: () => void
}

export const useBasemapStore = create<BasemapStore>((set) => ({
  basemap: 'streets',
  projection: 'globe',
  verticalExaggeration: 1,
  showTerrainAbove: true,
  showHeights: true,
  surfaceOpacity: 1,
  setDisplay: (d) => set(d),
  setBasemap: (basemap) => set({ basemap }),
  setProjection: (projection) => set({ projection }),
  cycleVerticalExaggeration: () =>
    set((s) => ({ verticalExaggeration: s.verticalExaggeration >= 3 ? 1 : s.verticalExaggeration + 1 })),
}))
