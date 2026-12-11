import type { RunwayInput } from '@ols/geometry'

/** The runway stored with a project. JSON turns unset elevations (NaN) into null. */
export function restoreRunway(stored: unknown): RunwayInput | null {
  const r = stored as Partial<RunwayInput> | null
  if (!r?.centerlineStart || !r.centerlineEnd || !r.threshold) return null
  const z = (v: unknown) => (typeof v === 'number' ? v : NaN)
  return {
    centerlineStart: r.centerlineStart,
    centerlineEnd: r.centerlineEnd,
    threshold: { ...r.threshold, z: z(r.threshold.z) },
    runwayEndElevation: z(r.runwayEndElevation),
    arpElevation: z(r.arpElevation),
    direction: r.direction === -1 ? -1 : 0,
  }
}
