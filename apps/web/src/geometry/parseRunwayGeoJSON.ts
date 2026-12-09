import type { Pt } from './math'
import type { RunwayInput } from './types'
import { dist2d } from './math'

interface GeoJSONFeatureCollection {
  type: 'FeatureCollection'
  crs?: { type: string; properties: { name: string } }
  features: GeoJSONFeature[]
}

interface GeoJSONFeature {
  type: 'Feature'
  geometry: GeoJSONGeometry
  properties: Record<string, unknown> | null
}

type GeoJSONGeometry =
  | { type: 'LineString'; coordinates: number[][] }
  | { type: 'MultiLineString'; coordinates: number[][][] }
  | { type: 'Point'; coordinates: number[] }

export interface ParseResult {
  runway: Omit<RunwayInput, 'direction'>
  detectedWkid: number | null
}

/** Extract EPSG code from a QGIS-style CRS URN like "urn:ogc:def:crs:EPSG::32618" */
function extractWkid(crs: GeoJSONFeatureCollection['crs']): number | null {
  if (!crs) return null
  const name = crs.properties?.name ?? ''
  const m = name.match(/EPSG::(\d+)/)
  return m ? parseInt(m[1], 10) : null
}

function toPt(coords: number[]): Pt & { _hasZ: boolean } {
  return { x: coords[0], y: coords[1], z: coords[2] ?? 0, _hasZ: coords[2] !== undefined }
}

function longestPart(coords: number[][][]): number[][] {
  return coords.reduce((best, part) => {
    const len = (p: number[][]): number => {
      let d = 0
      for (let i = 1; i < p.length; i++) {
        const dx = p[i][0] - p[i - 1][0]
        const dy = p[i][1] - p[i - 1][1]
        d += Math.hypot(dx, dy)
      }
      return d
    }
    return len(part) > len(best) ? part : best
  }, coords[0])
}

export function parseRunwayGeoJSON(
  raw: unknown,
  arpElevation: number,
  runwayEndElevation: number,
): ParseResult {
  const fc = raw as GeoJSONFeatureCollection
  if (fc.type !== 'FeatureCollection') throw new Error('Expected a GeoJSON FeatureCollection')

  let linePts: number[][] | null = null
  let thresholdCoords: number[] | null = null

  for (const f of fc.features) {
    const g = f.geometry
    if (!g) continue
    if (g.type === 'LineString') {
      linePts = g.coordinates
    } else if (g.type === 'MultiLineString') {
      linePts = longestPart(g.coordinates)
    } else if (g.type === 'Point' && !thresholdCoords) {
      thresholdCoords = g.coordinates
    }
  }

  if (!linePts || linePts.length < 2) throw new Error('No LineString found for runway centerline')
  if (!thresholdCoords) throw new Error('No Point found for threshold')

  const centerlineStart = toPt(linePts[0])
  const centerlineEnd = toPt(linePts[linePts.length - 1])
  const thresholdRaw = toPt(thresholdCoords)

  // Snap threshold z to the closest endpoint z only when the GeoJSON has no Z component
  if (!thresholdRaw._hasZ) {
    const dStart = dist2d(thresholdRaw, centerlineStart)
    const dEnd = dist2d(thresholdRaw, centerlineEnd)
    thresholdRaw.z = dStart < dEnd ? centerlineStart.z : centerlineEnd.z
  }

  const { _hasZ: _ignored, ...threshold } = thresholdRaw

  return {
    runway: {
      centerlineStart,
      centerlineEnd,
      threshold,
      runwayEndElevation,
      arpElevation,
    },
    detectedWkid: extractWkid(fc.crs),
  }
}
