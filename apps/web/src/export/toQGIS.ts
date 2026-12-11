import type { SurfaceFeature } from '@ols/geometry'
import { SURFACE_LABELS } from '@/types/surfaces'
import { numberOf, typeOf, type LayerId, type Results } from '@/lib/layers'

interface QGISFeature {
  type: 'Feature'
  geometry: {
    type: 'Polygon'
    coordinates: number[][][]
  }
  properties: {
    surface_type: string
    label: string
    /** Which of the surface's results (1, 2…). */
    result: number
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
  results: Results,
  wkid: number,
  projectName = 'OLS Surfaces',
): QGISFeatureCollection {
  const features: QGISFeature[] = []

  for (const [id, surfaceFeatures] of Object.entries(results) as [LayerId, SurfaceFeature[]][]) {
    const surfaceType = typeOf(id)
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
          result: numberOf(id),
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
