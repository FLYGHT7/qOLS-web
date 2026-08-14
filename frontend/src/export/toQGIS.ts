import type { SurfaceFeature } from '@/geometry/types'
import type { SurfaceType } from '@/types/surfaces'
import { SURFACE_LABELS } from '@/types/surfaces'

interface QGISFeature {
  type: 'Feature'
  geometry: {
    type: 'Polygon'
    coordinates: number[][][]
  }
  properties: {
    surface_type: string
    label: string
  }
}

interface QGISFeatureCollection {
  type: 'FeatureCollection'
  name: string
  crs: {
    type: 'name'
    properties: { name: string }
  }
  features: QGISFeature[]
}

/**
 * Build a QGIS-compatible GeoJSON FeatureCollection in the original projected CRS.
 * Coordinates stay in UTM (metres) — QGIS reads the `crs` field and projects correctly.
 */
export function buildQGISGeoJSON(
  results: Partial<Record<SurfaceType, SurfaceFeature[]>>,
  wkid: number,
  projectName = 'OLS Surfaces',
): QGISFeatureCollection {
  const features: QGISFeature[] = []

  for (const [surfaceType, surfaceFeatures] of Object.entries(results) as [SurfaceType, SurfaceFeature[]][]) {
    if (!surfaceFeatures || surfaceFeatures.length === 0) continue

    for (const sf of surfaceFeatures) {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          // Ring3D → [x, y, z] arrays; close the ring by repeating first point
          coordinates: sf.geometry.map((ring) => {
            const coords = ring.map((pt) => [pt.x, pt.y, pt.z])
            // GeoJSON requires closed rings (first == last)
            if (coords.length > 0) coords.push(coords[0])
            return coords
          }),
        },
        properties: {
          surface_type: SURFACE_LABELS[surfaceType] ?? surfaceType,
          label: sf.label,
        },
      })
    }
  }

  return {
    type: 'FeatureCollection',
    name: projectName,
    crs: {
      type: 'name',
      properties: {
        name: `urn:ogc:def:crs:EPSG::${wkid}`,
      },
    },
    features,
  }
}

/** Trigger a browser download of a JSON object as a .geojson file. */
export function downloadGeoJSON(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/geo+json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
