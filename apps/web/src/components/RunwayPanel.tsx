import { useRef, useState } from 'react'
import { useLayerStore } from '@/store/layerStore'
import { parseRunwayGeoJSON } from '@/lib/parseRunwayGeoJSON'
import { crsDef, implausibleReason, isSupportedWkid, SUPPORTED_CRS_HINT } from '@/map/projection'
import { useBasemapStore, BASEMAP_LABELS, type BasemapId } from '@/store/basemapStore'
import InputLayersPanel from './InputLayersPanel'
import LayerList from './LayerList'
import type { RunwayInput } from '@ols/geometry'

interface Props {
  direction: 0 | -1
  onDirectionChange: (d: 0 | -1) => void
}

type InputMode = 'draw' | 'upload'

const BASEMAPS: BasemapId[] = ['streets', 'topo', 'satellite']

export default function RunwayPanel({ direction, onDirectionChange }: Props) {
  const setRunwayInput = useLayerStore((s) => s.setRunwayInput)
  const setSR = useLayerStore((s) => s.setSpatialReferenceWkid)
  const runwayInput = useLayerStore((s) => s.runwayInput)
  const wkid = useLayerStore((s) => s.spatialReferenceWkid)

  const [mode, setMode] = useState<InputMode>('draw')
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const { basemap, setBasemap } = useBasemapStore()

  function handleFile(file: File) {
    setError(null)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const raw = JSON.parse(e.target?.result as string)
        const { runway, detectedWkid } = parseRunwayGeoJSON(raw, 2548.0, 2546.5)
        // Without a crs member the file is read in the CRS typed in the WKID field.
        const fileWkid = detectedWkid ?? wkid
        for (const p of [runway.centerlineStart, runway.centerlineEnd, runway.threshold]) {
          const reason = implausibleReason(p.x, p.y, fileWkid)
          if (reason) throw new Error(reason)
        }
        setSR(fileWkid)
        const input: RunwayInput = { ...runway, direction }
        setRunwayInput(input)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Parse error')
      }
    }
    reader.readAsText(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  const fmt = (n: number) => n.toFixed(1)

  return (
    <div className="flex flex-col h-full">

      {/* ── DRAW section label ──────────────────────────────────────────── */}
      <div className="px-3 pt-3 pb-1 shrink-0">
        <p className="text-[9px] font-semibold text-neutral-500 uppercase tracking-widest">Draw</p>
      </div>

      {/* ── Mode tabs ──────────────────────────────────────────────────── */}
      <div className="flex px-3 gap-1 shrink-0 pb-2">
        <button
          onClick={() => setMode('draw')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            mode === 'draw'
              ? 'bg-neutral-700 border-neutral-500 text-white'
              : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:bg-neutral-700 hover:text-neutral-200'
          }`}
        >
          ✏ Map
        </button>
        <button
          onClick={() => setMode('upload')}
          className={`flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
            mode === 'upload'
              ? 'bg-neutral-700 border-neutral-500 text-white'
              : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:bg-neutral-700 hover:text-neutral-200'
          }`}
        >
          ↑ GeoJSON
        </button>
      </div>

      {/* ── Content ────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-3 space-y-3 pb-2">
        {mode === 'draw' && (
          <InputLayersPanel direction={direction} />
        )}

        {mode === 'upload' && (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-neutral-400">WKID (CRS)</span>
                <input
                  type="number"
                  defaultValue={wkid}
                  key={wkid}
                  title={`Supported: ${SUPPORTED_CRS_HINT}`}
                  onBlur={(e) => {
                    const typed = e.target.value
                    const v = parseInt(typed)
                    if (isSupportedWkid(v)) {
                      setSR(v)
                      setError(null)
                    } else {
                      e.target.value = String(wkid)
                      setError(`EPSG:${typed || '?'} is not supported. Use ${SUPPORTED_CRS_HINT}.`)
                    }
                  }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                  className="w-24 bg-neutral-800 border border-neutral-600 rounded-sm px-2 py-0.5
                             text-right text-neutral-100 focus:outline-hidden focus:border-blue-500"
                />
              </div>
              <p className="text-[10px] text-neutral-500 text-right">{crsDef(wkid)?.name ?? 'Unsupported CRS'}</p>
            </div>

            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileRef.current?.click()}
              className="border border-dashed border-neutral-600 rounded-lg p-3 text-center cursor-pointer
                         hover:border-blue-500 hover:bg-neutral-800 transition-colors"
            >
              <input
                ref={fileRef}
                type="file"
                accept=".geojson,.json"
                className="hidden"
                onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
              />
              <p className="text-xs text-neutral-500">
                {runwayInput ? '↑ Replace GeoJSON' : 'Drop or click to load GeoJSON'}
              </p>
              <p className="text-[10px] text-neutral-600 mt-0.5">LineString + Point features</p>
            </div>

            {error && <p className="text-xs text-red-400">{error}</p>}

            {runwayInput && (
              <div className="text-[10px] text-neutral-500 font-mono space-y-0.5 border-t border-neutral-700 pt-2">
                <p>Start ({fmt(runwayInput.centerlineStart.x)}, {fmt(runwayInput.centerlineStart.y)})</p>
                <p>End &nbsp; ({fmt(runwayInput.centerlineEnd.x)}, {fmt(runwayInput.centerlineEnd.y)})</p>
                <p>THR &nbsp; ({fmt(runwayInput.threshold.x)}, {fmt(runwayInput.threshold.y)})</p>
                <p className="text-neutral-600">EPSG:{wkid}</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Layer list — always visible ──────────────────────────────── */}
      <LayerList />

      {/* ── BASEMAP section ──────────────────────────────────────────── */}
      <div className="border-t border-neutral-700 px-3 pt-2.5 pb-2 shrink-0">
        <p className="text-[9px] font-semibold text-neutral-500 uppercase tracking-widest mb-2">Basemap</p>
        <div className="grid grid-cols-3 gap-1">
          {BASEMAPS.map((b) => (
            <button
              key={b}
              onClick={() => setBasemap(b)}
              className={`py-1.5 text-[11px] rounded-lg border transition-colors ${
                basemap === b
                  ? 'bg-neutral-600 border-neutral-500 text-white font-medium'
                  : 'bg-neutral-800 border-neutral-700 text-neutral-400 hover:bg-neutral-700 hover:text-neutral-200'
              }`}
            >
              {BASEMAP_LABELS[b]}
            </button>
          ))}
        </div>
      </div>

      {/* ── Direction — bottom ─────────────────────────────────────────── */}
      <div className="px-3 pb-2.5 shrink-0">
        <button
          onClick={() => onDirectionChange(direction === 0 ? -1 : 0)}
          className="w-full py-1.5 text-xs text-neutral-300 bg-neutral-800 hover:bg-neutral-700
                     border border-neutral-600 rounded-lg transition-colors"
        >
          Dir: {direction === 0 ? 'Start → End' : 'End → Start'}
        </button>
      </div>
    </div>
  )
}
