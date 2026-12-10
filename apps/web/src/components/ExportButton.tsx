import { Download } from 'lucide-react'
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
      type="button"
      onClick={handleExport}
      disabled={!hasResults}
      title={hasResults ? 'Download GeoJSON (QGIS compatible)' : 'Calculate at least one surface first'}
      aria-label="Export GeoJSON"
      className="btn"
    >
      <Download aria-hidden className="size-4" />
      <span className="hidden md:inline">Export</span>
    </button>
  )
}
