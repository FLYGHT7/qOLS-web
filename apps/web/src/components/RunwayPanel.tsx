import { useRef, useState } from 'react'
import { useLayerStore } from '@/store/layerStore'
import { parseRunwayGeoJSON } from '@/lib/parseRunwayGeoJSON'
import { crsDef, implausibleReason, isSupportedWkid, SUPPORTED_CRS_HINT } from '@/map/projection'
import InputLayersPanel from './InputLayersPanel'
import CoordinateInput from './CoordinateInput'
import RunwayCoordinates from './RunwayCoordinates'
import { thresholdSide, type RunwayInput } from '@ols/geometry'
import type { RunwayClassification, AerodromeCode } from '@/types/api'

const CLASSIFICATIONS: RunwayClassification[] = [
  'Non-instrument',
  'Non-precision approach',
  'Precision Approach CAT I',
  'Precision Approach CAT II or III',
]

const CODES: AerodromeCode[] = ['1', '2', '3', '4']

interface Props {
  direction: 0 | -1
  onDirectionChange: (d: 0 | -1) => void
  onDetectDirection: (d: 0 | -1) => void
  cls: RunwayClassification
  onClsChange: (c: RunwayClassification) => void
  code: AerodromeCode
  onCodeChange: (c: AerodromeCode) => void
}

type InputMode = 'coords' | 'draw' | 'upload'

export default function RunwayPanel({ direction, onDirectionChange, onDetectDirection, cls, onClsChange, code, onCodeChange }: Props) {
  const setRunwayInput = useLayerStore((s) => s.setRunwayInput)
  const setSR = useLayerStore((s) => s.setSpatialReferenceWkid)
  const runwayInput = useLayerStore((s) => s.runwayInput)
  const wkid = useLayerStore((s) => s.spatialReferenceWkid)

  const [mode, setMode] = useState<InputMode>('coords')
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFile(file: File) {
    setError(null)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const raw = JSON.parse(e.target?.result as string)
        const { runway, detectedWkid } = parseRunwayGeoJSON(raw)
        // Without a crs member the file is read in the CRS typed in the WKID field.
        const fileWkid = detectedWkid ?? wkid
        for (const p of [runway.centerlineStart, runway.centerlineEnd, runway.threshold]) {
          const reason = implausibleReason(p.x, p.y, fileWkid)
          if (reason) throw new Error(reason)
        }
        setSR(fileWkid)
        const input: RunwayInput = { ...runway, direction: 0 }
        input.direction = thresholdSide(input)
        onDetectDirection(input.direction)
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

  return (
    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
      <div role="group" aria-label="Runway input" className="grid grid-cols-3 gap-1">
        <button type="button" className="btn" aria-pressed={mode === 'coords'} onClick={() => setMode('coords')}>
          Coords
        </button>
        <button type="button" className="btn" aria-pressed={mode === 'draw'} onClick={() => setMode('draw')}>
          Draw
        </button>
        <button type="button" className="btn" aria-pressed={mode === 'upload'} onClick={() => setMode('upload')}>
          GeoJSON
        </button>
      </div>

      {/* Hidden, not unmounted: typed coordinates survive a look at the other tabs. */}
      <div className={mode === 'coords' ? 'space-y-3' : 'hidden'}>
        <CoordinateInput onDetectDirection={onDetectDirection} />
        {runwayInput && <RunwayCoordinates runway={runwayInput} />}
      </div>

      {mode === 'draw' && <InputLayersPanel direction={direction} onDetectDirection={onDetectDirection} />}

      {mode === 'upload' && (
        <div className="space-y-3">
          <label className="flex items-center justify-between gap-2 text-xs text-neutral-300">
            WKID (CRS)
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
              className="field w-28 text-right tabular-nums"
            />
          </label>
          <p className="hint -mt-2 text-right">{crsDef(wkid)?.name ?? 'Unsupported CRS'}</p>

          <button
            type="button"
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
            className="w-full rounded-lg border border-dashed border-neutral-600 p-3 text-center
                       transition-colors hover:border-blue-500 hover:bg-neutral-800"
          >
            <span className="block text-xs text-neutral-100">
              {runwayInput ? 'Replace GeoJSON' : 'Drop or click to load GeoJSON'}
            </span>
            <span className="hint block">LineString + Point features</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".geojson,.json"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f) }}
          />

          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}

          {runwayInput && (
            <div className="space-y-0.5">
              <RunwayCoordinates runway={runwayInput} decimals={1} />
              <p className="hint">CRS EPSG:{wkid}</p>
            </div>
          )}
        </div>
      )}

      <div className="space-y-3 border-t border-neutral-800 pt-4">
        <fieldset className="space-y-1">
          <legend className="mb-1 text-xs text-neutral-300">Landing / take-off direction</legend>
          <div className="grid grid-cols-2 gap-1">
            <button type="button" className="btn" aria-pressed={direction === 0} onClick={() => onDirectionChange(0)}>
              THR 1 → THR 2
            </button>
            <button type="button" className="btn" aria-pressed={direction === -1} onClick={() => onDirectionChange(-1)}>
              THR 2 → THR 1
            </button>
          </div>
        </fieldset>

        <label className="block space-y-1 text-xs text-neutral-300">
          <span>Classification</span>
          <select
            value={cls}
            onChange={(e) => onClsChange(e.target.value as RunwayClassification)}
            className="field w-full"
          >
            {CLASSIFICATIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend className="mb-1 text-xs text-neutral-300">Aerodrome code</legend>
          <div className="grid grid-cols-4 gap-1">
            {CODES.map((c) => (
              <button type="button" key={c} className="btn" aria-pressed={code === c} onClick={() => onCodeChange(c)}>
                {c}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  )
}
