import type { SurfaceFeature } from '@ols/geometry'
import { projectedToWGS84 } from './projection'

type GeoJSONPolygon = {
  type: 'Feature'
  geometry: { type: 'Polygon'; coordinates: [number, number][][] }
  properties: { label: string }
}

export type GeoJSONFC = { type: 'FeatureCollection'; features: GeoJSONPolygon[] }

export function emptyGeoJSON(): GeoJSONFC {
  return { type: 'FeatureCollection', features: [] }
}

// Signed area using the Shoelace formula in UTM (Cartesian — no projection distortion).
// Negative = clockwise, positive = counterclockwise.
function signedAreaUTM(ring: { x: number; y: number }[]): number {
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += (ring[i].x + ring[j].x) * (ring[i].y - ring[j].y)
  }
  return a / 2
}

/** Convert SurfaceFeature[] (UTM) to a WGS84 GeoJSON FeatureCollection for MapLibre. */
export function featuresToGeoJSON(features: SurfaceFeature[], wkid: number): GeoJSONFC {
  return {
    type: 'FeatureCollection',
    features: features.map((f) => ({
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: f.geometry.map((ring) => {
          const coords: [number, number][] = ring.map((pt) => projectedToWGS84(pt.x, pt.y, wkid))
          // GeoJSON spec: exterior rings must be counterclockwise.
          // Our geometry produces clockwise rings for certain azimuths; reverse them.
          if (signedAreaUTM(ring) < 0) coords.reverse()
          // GeoJSON spec: ring must be closed (first === last point).
          coords.push(coords[0])
          return coords
        }),
      },
      properties: { label: f.label },
    })),
  }
}

/** Compute [west, south, east, north] bounding box from a GeoJSON FeatureCollection. */
export function geoJSONBounds(fc: GeoJSONFC): [number, number, number, number] | null {
  let minLng = Infinity, minLat = Infinity, maxLng = -Infinity, maxLat = -Infinity
  for (const f of fc.features) {
    for (const ring of f.geometry.coordinates) {
      for (const [lng, lat] of ring) {
        if (lng < minLng) minLng = lng
        if (lat < minLat) minLat = lat
        if (lng > maxLng) maxLng = lng
        if (lat > maxLat) maxLat = lat
      }
    }
  }
  if (!isFinite(minLng)) return null
  return [minLng, minLat, maxLng, maxLat]
}
