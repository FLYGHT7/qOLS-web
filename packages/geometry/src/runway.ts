/**
 * From what the user enters (a centerline, one threshold, the elevation of each end and a landing
 * direction) to the inputs each qOLS script expects. The surface functions stay literal ports of
 * the scripts; everything the QGIS dock widget or the user did by hand lives here.
 */
import { dist2d } from './math.ts'
import type { RunwayInput } from './types.ts'

type Direction = RunwayInput['direction']

const opposite = (d: Direction): Direction => (d === 0 ? -1 : 0)

/** Which end of the centerline the threshold is on, as the direction that lands on it. */
export function thresholdSide(runway: RunwayInput): Direction {
  return dist2d(runway.threshold, runway.centerlineStart) <= dist2d(runway.threshold, runway.centerlineEnd) ? 0 : -1
}

/**
 * Runway as the approach and transitional scripts take it. In the stored runway `threshold.z` is
 * the elevation of the START end (Z0) and `runwayEndElevation` that of the END (ZE); the result
 * has the landing threshold and its elevation first. Landing the opposite way from the given
 * threshold uses the other runway end as threshold.
 */
export function landingRunway(runway: RunwayInput): RunwayInput {
  const { direction, threshold } = runway
  const end = direction === 0 ? runway.centerlineStart : runway.centerlineEnd
  const point = thresholdSide(runway) === direction ? threshold : end
  const [z0, ze] = direction === 0
    ? [threshold.z, runway.runwayEndElevation]
    : [runway.runwayEndElevation, threshold.z]
  return { ...runway, threshold: { x: point.x, y: point.y, z: z0 }, runwayEndElevation: ze }
}

/** OFZ_UTM.py reads the direction the other way round from the approach script. */
export function ofzRunway(runway: RunwayInput): RunwayInput {
  const landing = landingRunway(runway)
  return { ...landing, direction: opposite(landing.direction) }
}

/** Take-off in the `departure` direction: the surface starts at the far end of that direction (DER). */
export function takeOffRunway(runway: RunwayInput, departure: Direction): RunwayInput {
  const der = departure === 0 ? runway.centerlineEnd : runway.centerlineStart
  const elevation = departure === 0 ? runway.runwayEndElevation : runway.threshold.z
  return {
    ...runway,
    threshold: { x: der.x, y: der.y, z: elevation },
    runwayEndElevation: elevation,
    direction: opposite(departure),
  }
}

/** Inner horizontal height above the aerodrome datum (Annex 14, Table 4-1). */
export const INNER_HORIZONTAL_HEIGHT_M = 45

/** Conical outer edge, as the qOLS dock widget and conical.py derive it. */
export function conicalAboveInnerHorizontal(p: {
  arpElevation: number
  innerRadiusM: number
  heightM: number
  slopePct: number
}): { radiusM: number; topElevationM: number } {
  return {
    radiusM: p.innerRadiusM + (p.heightM * 100) / p.slopePct,
    topElevationM: p.arpElevation + INNER_HORIZONTAL_HEIGHT_M + p.heightM,
  }
}
