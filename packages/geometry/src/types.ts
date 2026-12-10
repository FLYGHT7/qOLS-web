import type { Pt } from './math.ts'

export type { Pt }

/** Runway input data fed into every surface calculator. All coords are projected (UTM). */
export interface RunwayInput {
  centerlineStart: Pt   // Runway start vertex (projected)
  centerlineEnd: Pt     // Runway end vertex (projected)
  /** Threshold point. Z = threshold elevation (Z0 in ICAO notation). */
  threshold: Pt
  /** Elevation of the far runway end (ZE). */
  runwayEndElevation: number
  /** Aerodrome Reference Point elevation (ARPH). Used to compute ZIH = 45 + ARPH. */
  arpElevation: number
  /** qOLS `s`: 0 = Start to End (approach lies before the start), -1 = End to Start. */
  direction: 0 | -1
}

/** A 3D polygon ring (outer ring). Not closed — first ≠ last point. */
export type Ring3D = Pt[]

/** A surface feature: one or more rings (outer ring + optional holes). */
export interface SurfaceFeature {
  /** rings[0] = outer ring; rings[1+] = holes (rarely used for OLS). */
  geometry: Ring3D[]
  label: string
}
