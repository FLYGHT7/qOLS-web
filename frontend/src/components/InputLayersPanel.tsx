import { useEffect } from 'react'
import { useGeometryLayerStore } from '@/store/geometryLayerStore'
import { useDrawStore } from '@/store/drawStore'
import { useLayerStore } from '@/store/layerStore'
import { wgs84ToUTM } from '@/map/projection'

interface Props {
  direction: 0 | -1
}

export default function InputLayersPanel({ direction }: Props) {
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

  // Auto-confirm whenever the selected runway, threshold, or direction changes.
  useEffect(() => {
    if (!selectedRunway || !selectedThreshold) {
      clearRunway()
      return
    }

    const start = wgs84ToUTM(selectedRunway.start.lng,           selectedRunway.start.lat)
    const end   = wgs84ToUTM(selectedRunway.end.lng,             selectedRunway.end.lat)
    const thr   = wgs84ToUTM(selectedThreshold.position.lng,     selectedThreshold.position.lat)

    setSR(start.wkid)
    const prev = useLayerStore.getState().runwayInput
    setRunwayInput({
      centerlineStart:    { x: start.x, y: start.y, z: 0 },
      centerlineEnd:      { x: end.x,   y: end.y,   z: 0 },
      threshold:          { x: thr.x,   y: thr.y,   z: prev?.threshold.z ?? 2548.0 },
      runwayEndElevation: prev?.runwayEndElevation ?? 2546.5,
      arpElevation:       prev?.arpElevation       ?? 2548.0,
      direction,
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRunwayId, selectedThresholdId, direction])

  function cancelDraw() {
    useDrawStore.setState({ mode: 'none', pendingStart: null })
  }

  const drawLabel =
    mode === 'runway-start' ? 'Click first endpoint on map…' :
    mode === 'runway-end'   ? 'Click second endpoint on map…' :
    mode === 'threshold'    ? 'Click threshold position on map…' : null

  return (
    <div className="space-y-4">
      {/* ── Active draw mode banner ──────────────────────────────────── */}
      {drawLabel && (
        <div className="flex items-center justify-between bg-yellow-900/40 border border-yellow-600 rounded-sm px-2 py-1.5">
          <span className="text-xs text-yellow-300">{drawLabel}</span>
          <button onClick={cancelDraw} className="text-[10px] text-yellow-500 hover:text-yellow-300">Cancel</button>
        </div>
      )}

      {/* ── Runway layer ─────────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[10px] text-neutral-400 uppercase tracking-wide">Runway Layer</p>
          <button
            onClick={() => setMode('runway-start')}
            disabled={mode !== 'none'}
            className="text-[10px] px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 border border-neutral-600
                       hover:border-neutral-500 disabled:opacity-40 text-neutral-300 hover:text-white
                       rounded-lg transition-colors"
          >
            + Draw
          </button>
        </div>

        {runways.length === 0 ? (
          <p className="text-[10px] text-neutral-600 italic">No runways drawn</p>
        ) : (
          <div className="flex gap-1">
            <select
              value={selectedRunwayId ?? ''}
              onChange={(e) => selectRunway(e.target.value || null)}
              className="flex-1 bg-neutral-800 border border-neutral-600 rounded-sm px-2 py-1
                         text-xs text-neutral-200 focus:outline-hidden focus:border-blue-500"
            >
              {runways.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <button
              onClick={() => selectedRunwayId && removeRunway(selectedRunwayId)}
              disabled={!selectedRunwayId}
              className="px-2 py-1 text-xs bg-neutral-700 hover:bg-red-900 text-neutral-400
                         hover:text-white rounded-sm transition-colors disabled:opacity-40"
            >✕</button>
          </div>
        )}

        <p className="text-[10px] text-neutral-500">
          {runways.length === 0
            ? 'No runways drawn'
            : `${runways.length} runway${runways.length > 1 ? 's' : ''} drawn`}
        </p>
      </div>

      {/* ── Threshold layer ──────────────────────────────────────────── */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[10px] text-neutral-400 uppercase tracking-wide">Threshold Layer</p>
          <button
            onClick={() => setMode('threshold')}
            disabled={mode !== 'none'}
            className="text-[10px] px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 border border-neutral-600
                       hover:border-neutral-500 disabled:opacity-40 text-neutral-300 hover:text-white
                       rounded-lg transition-colors"
          >
            + Draw
          </button>
        </div>

        {thresholds.length === 0 ? (
          <p className="text-[10px] text-neutral-600 italic">No thresholds drawn</p>
        ) : (
          <div className="flex gap-1">
            <select
              value={selectedThresholdId ?? ''}
              onChange={(e) => selectThreshold(e.target.value || null)}
              className="flex-1 bg-neutral-800 border border-neutral-600 rounded-sm px-2 py-1
                         text-xs text-neutral-200 focus:outline-hidden focus:border-blue-500"
            >
              {thresholds.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <button
              onClick={() => selectedThresholdId && removeThreshold(selectedThresholdId)}
              disabled={!selectedThresholdId}
              className="px-2 py-1 text-xs bg-neutral-700 hover:bg-red-900 text-neutral-400
                         hover:text-white rounded-sm transition-colors disabled:opacity-40"
            >✕</button>
          </div>
        )}

        <p className="text-[10px] text-neutral-500">
          {thresholds.length === 0
            ? 'No thresholds drawn'
            : `${thresholds.length} threshold${thresholds.length > 1 ? 's' : ''} drawn`}
        </p>
      </div>

      {/* ── Status: confirmed coords ──────────────────────────────────── */}
      {runwayInput && (() => {
        const f = (n: number) => n.toFixed(0)
        return (
          <div className="text-[10px] text-neutral-500 font-mono space-y-0.5 pt-1 border-t border-neutral-700">
            <p className="text-neutral-400 text-[9px] uppercase tracking-wider mb-0.5">Confirmed</p>
            <p>Start ({f(runwayInput.centerlineStart.x)}, {f(runwayInput.centerlineStart.y)})</p>
            <p>End &nbsp; ({f(runwayInput.centerlineEnd.x)}, {f(runwayInput.centerlineEnd.y)})</p>
            <p>THR &nbsp; ({f(runwayInput.threshold.x)}, {f(runwayInput.threshold.y)})</p>
          </div>
        )
      })()}
    </div>
  )
}
