import type { RunwayInput } from '@ols/geometry'

/** The three elevations of a runway: START end (Z0), END end (ZE) and ARP. NaN = not entered yet. */
export type ElevationKey = 'start' | 'end' | 'arp'

export const ELEVATION_LABELS: Record<ElevationKey, string> = { start: 'Z0 (start)', end: 'ZE (end)', arp: 'ARPH' }

export function elevationOf(runway: RunwayInput, key: ElevationKey): number {
  if (key === 'start') return runway.threshold.z
  return key === 'end' ? runway.runwayEndElevation : runway.arpElevation
}

export function missingElevations(runway: RunwayInput, keys: ElevationKey[]): string[] {
  return keys.filter((k) => !Number.isFinite(elevationOf(runway, k))).map((k) => ELEVATION_LABELS[k])
}
