import { create } from 'zustand'

export type BasemapId = 'dark' | 'light' | 'voyager' | 'satellite'

export const BASEMAP_LABELS: Record<BasemapId, string> = {
  dark:      'Dark',
  light:     'Light',
  voyager:   'Streets',
  satellite: 'Satellite',
}

export const BASEMAP_TILE_URLS: Record<BasemapId, { url: string; subdomains?: string[] }> = {
  dark:      { url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', subdomains: ['a', 'b', 'c', 'd'] },
  light:     { url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', subdomains: ['a', 'b', 'c', 'd'] },
  voyager:   { url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', subdomains: ['a', 'b', 'c', 'd'] },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
}

export type ProjectionId = 'mercator' | 'globe'

interface BasemapStore {
  basemap: BasemapId
  projection: ProjectionId
  setBasemap: (b: BasemapId) => void
  setProjection: (p: ProjectionId) => void
}

export const useBasemapStore = create<BasemapStore>((set) => ({
  basemap: 'dark',
  projection: 'globe',
  setBasemap: (basemap) => set({ basemap }),
  setProjection: (projection) => set({ projection }),
}))
