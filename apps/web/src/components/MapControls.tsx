import { ArrowDownToDot, Building2, Globe, Layers, Minus, Plus, RotateCcw } from 'lucide-react'
import { useBasemapStore, BASEMAP_LABELS, type BasemapId } from '@/store/basemapStore'
import { useBuildingStore } from '@/store/buildingStore'

const BASEMAPS: BasemapId[] = ['streets', 'topo', 'satellite']

interface Props {
  onZoomIn: () => void
  onZoomOut: () => void
  onResetView: () => void
  onTopView: () => void
}

/** Basemap and view controls, together over the map. */
export default function MapControls({ onZoomIn, onZoomOut, onResetView, onTopView }: Props) {
  const { showTerrainAbove, showHeights, surfaceOpacity, setDisplay } = useBasemapStore()
  const { basemap, setBasemap, projection, setProjection, verticalExaggeration, cycleVerticalExaggeration } =
    useBasemapStore()
  const buildings = useBuildingStore((s) => s.enabled)
  const toggleBuildings = useBuildingStore((s) => s.toggleEnabled)
  const globe = projection === 'globe'
  const group = 'glass flex gap-0.5 rounded-full p-1'

  return (
    <div className="absolute top-18 right-(--map-right) left-(--map-left) z-10 flex flex-wrap justify-end gap-1.5 pointer-events-none *:pointer-events-auto">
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
        <button type="button" className="btn btn-ghost btn-icon" onClick={onTopView} aria-label="Top view" title="Top view">
          <ArrowDownToDot aria-hidden className="size-4" />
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
      <details className="relative">
        <summary className="btn glass h-10.5 list-none px-4 [&::-webkit-details-marker]:hidden" title="Surface display">
          <Layers aria-hidden className="size-4" />
          Display
        </summary>
        <div className="glass absolute top-full right-0 mt-2 w-64 space-y-3 rounded-2xl p-4 text-xs text-neutral-200">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showTerrainAbove} onChange={(e) => setDisplay({ showTerrainAbove: e.target.checked })} />
            Terrain above surfaces (red)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={showHeights} onChange={(e) => setDisplay({ showHeights: e.target.checked })} />
            Surface heights
          </label>
          <label className="block space-y-1">
            <span className="flex justify-between">
              Surface opacity
              <span className="tabular-nums text-neutral-400">{Math.round(surfaceOpacity * 100)}%</span>
            </span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.1}
              value={surfaceOpacity}
              onChange={(e) => setDisplay({ surfaceOpacity: Number(e.target.value) })}
              className="w-full"
            />
          </label>
        </div>
      </details>
    </div>
  )
}
