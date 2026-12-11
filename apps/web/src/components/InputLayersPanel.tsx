import { useEffect, useRef } from 'react'
import { thresholdSide, type RunwayInput } from '@ols/geometry'
import { Plus, Trash2 } from 'lucide-react'
import { useGeometryLayerStore } from '@/store/geometryLayerStore'
import { useDrawStore } from '@/store/drawStore'
import { useLayerStore } from '@/store/layerStore'
import { wgs84ToUTM } from '@/map/projection'
import RunwayCoordinates from './RunwayCoordinates'

interface Props {
  direction: 0 | -1
  /** Called when a new runway/threshold pair is confirmed, with the end the threshold is on. */
  onDetectDirection: (d: 0 | -1) => void
}

export default function InputLayersPanel({ direction, onDetectDirection }: Props) {
  const {
    runways, thresholds,
    selectedRunwayId, selectedThresholdId,
    removeRunway, removeThreshold,
    selectRunway, selectThreshold,
  } = useGeometryLayerStore()

  const { mode, setMode } = useDrawStore()
  const setRunwayInput = useLayerStore((s) => s.setRunwayInput)
  const clearRunway    = useLayerStore((s) => s.clearRunway)
  const setSR          = useLayerStore((s) => s.setSpatialReferenceWkid)
  const runwayInput    = useLayerStore((s) => s.runwayInput)

  const selectedRunway    = runways.find((r) => r.id === selectedRunwayId)
  const selectedThreshold = thresholds.find((t) => t.id === selectedThresholdId)

  const hadPair = useRef(false)

  // Auto-confirm whenever the selected runway, threshold, or direction changes.
  useEffect(() => {
    if (!selectedRunway || !selectedThreshold) {
      // Only a drawn pair that was just removed; a runway from coordinates or a file stays.
      if (hadPair.current) clearRunway()
      hadPair.current = false
      return
    }
    hadPair.current = true

    const start = wgs84ToUTM(selectedRunway.start.lng,           selectedRunway.start.lat)
    const end   = wgs84ToUTM(selectedRunway.end.lng,             selectedRunway.end.lat, start.wkid)
    const thr   = wgs84ToUTM(selectedThreshold.position.lng,     selectedThreshold.position.lat, start.wkid)

    setSR(start.wkid)
    const prev = useLayerStore.getState().runwayInput
    const same = (a?: { x: number; y: number }, b?: { x: number; y: number }) => a?.x === b?.x && a?.y === b?.y
    const sameRunway = same(prev?.centerlineStart, start) && same(prev?.centerlineEnd, end)
    const sameThreshold = same(prev?.threshold, thr)
    const input: RunwayInput = {
      centerlineStart:    { x: start.x, y: start.y, z: 0 },
      centerlineEnd:      { x: end.x,   y: end.y,   z: 0 },
      threshold:          { x: thr.x,   y: thr.y,   z: sameRunway ? prev!.threshold.z : NaN },
      runwayEndElevation: sameRunway ? prev!.runwayEndElevation : NaN,
      arpElevation:       sameRunway ? prev!.arpElevation : NaN,
      direction,
    }
    // New points set the landing direction from the threshold; otherwise keep the toggle.
    if (!sameRunway || !sameThreshold) {
      input.direction = thresholdSide(input)
      onDetectDirection(input.direction)
    }
    // Elevations left unset (NaN) are measured at the new points. A moved threshold changes the
    // elevation of the side it was on and of the side it is on now.
    if (sameRunway && !sameThreshold) {
      for (const side of [thresholdSide(prev!), thresholdSide(input)]) {
        if (side === 0) input.threshold.z = NaN
        else input.runwayEndElevation = NaN
      }
    }
    setRunwayInput(input)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRunwayId, selectedThresholdId, direction])

  return (
    <div className="space-y-4">
      <LayerPicker
        title="Runway"
        empty="Draw the runway centerline with two clicks on the map."
        items={runways}
        selectedId={selectedRunwayId}
        onSelect={selectRunway}
        onRemove={removeRunway}
        onDraw={() => setMode('runway-start')}
        busy={mode !== 'none'}
      />
      <LayerPicker
        title="Threshold"
        empty="Place the landing threshold on the map."
        items={thresholds}
        selectedId={selectedThresholdId}
        onSelect={selectThreshold}
        onRemove={removeThreshold}
        onDraw={() => setMode('threshold')}
        busy={mode !== 'none'}
      />

      {/* ── Status: confirmed coords ──────────────────────────────────── */}
      {runwayInput && (
        <RunwayCoordinates runway={runwayInput} />
      )}
    </div>
  )
}

function LayerPicker({
  title, empty, items, selectedId, onSelect, onRemove, onDraw, busy,
}: {
  title: string
  empty: string
  items: { id: string; name: string }[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onRemove: (id: string) => void
  onDraw: () => void
  busy: boolean
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <p className="text-xs text-neutral-300">{title}</p>
        <button type="button" className="btn" onClick={onDraw} disabled={busy}>
          <Plus aria-hidden className="size-3.5" /> Draw
        </button>
      </div>
      {items.length === 0 ? (
        <p className="hint">{empty}</p>
      ) : (
        <div className="flex gap-1">
          <select
            aria-label={title}
            value={selectedId ?? ''}
            onChange={(e) => onSelect(e.target.value || null)}
            className="field flex-1"
          >
            {items.map((i) => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-icon"
            onClick={() => selectedId && onRemove(selectedId)}
            disabled={!selectedId}
            aria-label={`Remove selected ${title.toLowerCase()}`}
            title="Remove"
          >
            <Trash2 aria-hidden className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}
