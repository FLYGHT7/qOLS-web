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
