import { Building2, Globe, Minus, Plus, RotateCcw } from 'lucide-react'
import { useBasemapStore, BASEMAP_LABELS, type BasemapId } from '@/store/basemapStore'
import { useBuildingStore } from '@/store/buildingStore'

const BASEMAPS: BasemapId[] = ['streets', 'topo', 'satellite']

interface Props {
  onZoomIn: () => void
  onZoomOut: () => void
  onResetView: () => void
}

/** Basemap and view controls, together over the map. */
export default function MapControls({ onZoomIn, onZoomOut, onResetView }: Props) {
  const { basemap, setBasemap, projection, setProjection, verticalExaggeration, cycleVerticalExaggeration } =
    useBasemapStore()
  const buildings = useBuildingStore((s) => s.enabled)
  const toggleBuildings = useBuildingStore((s) => s.toggleEnabled)
  const globe = projection === 'globe'
  const group = 'flex gap-0.5 rounded-lg border border-neutral-700 bg-neutral-900 p-0.5 shadow-lg'

  return (
    <div className="absolute top-2 right-2 left-2 z-10 flex flex-wrap justify-end gap-1.5 pointer-events-none *:pointer-events-auto">
      <div role="group" aria-label="Basemap" className={group}>
        {BASEMAPS.map((b) => (
          <button type="button" key={b} className="btn btn-ghost" aria-pressed={basemap === b} onClick={() => setBasemap(b)}>
            {BASEMAP_LABELS[b]}
          </button>
        ))}
      </div>
      <div role="group" aria-label="View" className={group}>
        <button type="button" className="btn btn-ghost btn-icon" onClick={onZoomIn} aria-label="Zoom in" title="Zoom in">
          <Plus aria-hidden className="size-4" />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" onClick={onZoomOut} aria-label="Zoom out" title="Zoom out">
          <Minus aria-hidden className="size-4" />
        </button>
        <button type="button" className="btn btn-ghost btn-icon" onClick={onResetView} aria-label="Reset view" title="Reset view">
          <RotateCcw aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-pressed={globe}
          aria-label="Globe view"
          title={globe ? 'Switch to flat map' : 'Switch to globe view'}
          onClick={() => setProjection(globe ? 'mercator' : 'globe')}
        >
          <Globe aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-icon tabular-nums"
          aria-pressed={verticalExaggeration > 1}
          aria-label={`Terrain vertical exaggeration ${verticalExaggeration}×`}
          title={`Terrain vertical exaggeration: ${verticalExaggeration}× (click to change)`}
          onClick={cycleVerticalExaggeration}
        >
          {verticalExaggeration}×
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-pressed={buildings}
          aria-label="3D buildings"
          title={buildings ? 'Hide 3D buildings' : 'Show 3D buildings'}
          onClick={toggleBuildings}
        >
          <Building2 aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  )
}
