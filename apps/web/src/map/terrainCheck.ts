/**
 * Threshold elevation vs terrain. A runway whose Z0 is hundreds of metres away from the ground under
 * it means wrong elevations or coordinates in the wrong CRS; the surfaces would then float above or
 * sink below the terrain and the 3D check against hills is meaningless.
 */

/** Larger than DEM error (World Terrain is ~10–20 m) plus runway fill, smaller than any real mistake. */
export const ELEVATION_TOLERANCE_M = 50

export interface ElevationMismatch {
  /** Threshold elevation from the input (AMSL). */
  thresholdM: number
  /** Ground under the threshold (AMSL). */
  terrainM: number
}

/**
 * @param thresholdAmsl   Z0 of the runway input (metres above mean sea level)
 * @param terrainEllipsoidal height of the terrain under the threshold (metres above the WGS84 ellipsoid)
 * @param geoidN          EGM96 undulation at the threshold (ellipsoidal = AMSL + N)
 */
export function elevationMismatch(
  thresholdAmsl: number,
  terrainEllipsoidal: number,
  geoidN: number,
): ElevationMismatch | null {
  const terrainM = terrainEllipsoidal - geoidN
  if (!Number.isFinite(thresholdAmsl) || !Number.isFinite(terrainM)) return null
  return Math.abs(thresholdAmsl - terrainM) > ELEVATION_TOLERANCE_M ? { thresholdM: thresholdAmsl, terrainM } : null
}

/** Points sampled along the centerline, ends included (about every 150 m on a long runway). */
export const RUNWAY_SAMPLES = 25

/** Terrain heights above the ellipsoid: along the centerline (start → end) and at the threshold. */
export interface TerrainSamples {
  line: number[]
  threshold: number
}

/**
 * AMSL elevations measured from the terrain model: Z0 at the start, ZE at the end (on the
 * threshold's side, at the threshold itself), and as ARP the highest point (ICAO aerodrome
 * elevation = highest point of the landing area). An approximation, not survey data: the model is
 * typically within a few metres, up to ~20 m.
 *
 * @param side end of the centerline the threshold is on (0 = start, -1 = end)
 */
export function terrainElevations(
  { line, threshold }: TerrainSamples,
  geoidN: number,
  side: 0 | -1,
): { start: number; end: number; arp: number } | null {
  if (line.length < 2 || ![...line, threshold].every(Number.isFinite)) return null
  const amsl = (h: number) => Math.round((h - geoidN) * 10) / 10
  return {
    start: amsl(side === 0 ? threshold : line[0]),
    end: amsl(side === -1 ? threshold : line[line.length - 1]),
    arp: amsl(Math.max(...line, threshold)),
  }
}
