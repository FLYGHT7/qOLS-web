import type { Pt } from './math'

export type { Pt }

export interface RunwayInput {
  centerlineStart: Pt
  centerlineEnd: Pt
  threshold: Pt
  runwayEndElevation: number
  arpElevation: number
  direction: 0 | -1
}

export type Ring3D = Pt[]

export interface SurfaceFeature {
  geometry: Ring3D[]
  label: string
}
