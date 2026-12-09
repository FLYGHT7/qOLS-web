import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { useProjectStore } from '@/store/projectStore'
import { buildQGISGeoJSON, downloadGeoJSON } from '@/export/toQGIS'

export default function ExportButton() {
  const results = useSurfaceStore((s) => s.results)
  const wkid = useLayerStore((s) => s.spatialReferenceWkid)
  const projectName = useProjectStore((s) => s.projectName)

  const hasResults = Object.values(results).some((f) => f && f.length > 0)

  function handleExport() {
    const name = projectName.trim() || 'ols_surfaces'
    const geojson = buildQGISGeoJSON(results, wkid, name)
    const filename = `${name.replace(/\s+/g, '_').toLowerCase()}_EPSG${wkid}.geojson`
    downloadGeoJSON(geojson, filename)
  }

  return (
    <button
      onClick={handleExport}
      disabled={!hasResults}
      title={hasResults ? 'Download GeoJSON (QGIS compatible)' : 'Calculate at least one surface first'}
      className="shrink-0 bg-neutral-700 hover:bg-neutral-600 disabled:bg-neutral-800
                 disabled:text-neutral-600 text-neutral-200 text-xs font-medium px-3 py-1
                 rounded-sm transition-colors"
    >
      ↓ GeoJSON
    </button>
  )
}
