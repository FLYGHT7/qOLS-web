import { lazy, Suspense, useState } from 'react'
import RunwayPanel from '@/components/RunwayPanel'
import SurfacePanel from '@/components/SurfacePanel'
import SaveProjectBar from '@/components/SaveProjectBar'
import ProjectsDrawer from '@/components/ProjectsDrawer'
import ExportButton from '@/components/ExportButton'
import { useIcaoRules } from '@/hooks/useIcaoRules'
import { useLayerStore } from '@/store/layerStore'
import { useSurfaceStore } from '@/store/surfaceStore'
import type { RunwayClassification, AerodromeCode } from '@/types/api'

// Cesium is ~4 MB: load it in its own chunk so the panels render before the map engine arrives.
const MapView = lazy(() => import('@/map/MapView'))

const CLASSIFICATIONS: RunwayClassification[] = [
  'Non-instrument',
  'Non-precision approach',
  'Precision Approach CAT I',
  'Precision Approach CAT II or III',
]

const CODES: AerodromeCode[] = ['1', '2', '3', '4']

export default function App() {
  const { rules, loading } = useIcaoRules()
  const [cls, setCls] = useState<RunwayClassification>('Precision Approach CAT I')
  const [code, setCode] = useState<AerodromeCode>('4')
  const [direction, setDirection] = useState<0 | -1>(0)
  const [leftOpen, setLeftOpen] = useState(true)
  const [rightOpen, setRightOpen] = useState(true)
  const setRunwayInput = useLayerStore((s) => s.setRunwayInput)
  const runwayInput = useLayerStore((s) => s.runwayInput)
  const surfaceResults = useSurfaceStore((s) => s.results)
  const calculatedCount = Object.values(surfaceResults).filter((r) => r && r.length > 0).length

  function handleDirectionChange(d: 0 | -1) {
    setDirection(d)
    if (runwayInput) setRunwayInput({ ...runwayInput, direction: d })
  }

  const arpElevation = runwayInput?.arpElevation ?? 0

  const tabBtnCls =
    'w-7 h-7 flex items-center justify-center rounded-sm text-neutral-400 hover:text-white ' +
    'hover:bg-neutral-700 transition-colors shrink-0 text-base leading-none'

  return (
    <div className="flex h-full w-full">

      {/* ── Left sidebar — Input Layers ─────────────────────────────────────── */}
      <aside
        className={`shrink-0 bg-neutral-900 border-r border-neutral-700 flex flex-col
                    overflow-hidden transition-[width] duration-200 ease-in-out
                    ${leftOpen ? 'w-[220px]' : 'w-9'}`}
      >
        {/* Collapsed strip — just the expand button */}
        {!leftOpen && (
          <div className="flex flex-col items-center pt-2 gap-3">
            <button
              className={tabBtnCls}
              title="Expand Layers panel"
              onClick={() => setLeftOpen(true)}
            >
              ›
            </button>
            <span
              className="text-[9px] font-semibold text-neutral-600 uppercase tracking-widest"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              Layers
            </span>
          </div>
        )}

        {/* Expanded content */}
        <div
          className={`flex-1 flex flex-col overflow-hidden transition-opacity duration-150
                      ${leftOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        >
          {/* Collapse button row */}
          <div className="flex justify-end px-2 pt-2 shrink-0">
            <button
              className={tabBtnCls}
              title="Collapse Layers panel"
              onClick={() => setLeftOpen(false)}
            >
              ‹
            </button>
          </div>

          <RunwayPanel direction={direction} onDirectionChange={handleDirectionChange} />
        </div>
      </aside>

      {/* ── Map ──────────────────────────────────────────────────────────────── */}
      <Suspense
        fallback={
          <div className="flex-1 grid place-items-center bg-neutral-950 text-xs text-neutral-500">
            Loading map…
          </div>
        }
      >
        <MapView className="flex-1" />
      </Suspense>

      {/* ── Right sidebar — Surface forms ─────────────────────────────────── */}
      <aside
        className={`shrink-0 bg-neutral-900 border-l border-neutral-700 flex flex-col
                    overflow-hidden transition-[width] duration-200 ease-in-out
                    ${rightOpen ? 'w-[300px]' : 'w-9'}`}
      >
        {/* Collapsed strip — just the expand button */}
        {!rightOpen && (
          <div className="flex flex-col items-center pt-2 gap-3">
            <button
              className={tabBtnCls}
              title="Expand Surfaces panel"
              onClick={() => setRightOpen(true)}
            >
              ‹
            </button>
            <span
              className="text-[9px] font-semibold text-neutral-600 uppercase tracking-widest"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              Surfaces
            </span>
          </div>
        )}

        {/* Expanded content */}
        <div
          className={`flex-1 flex flex-col overflow-hidden transition-opacity duration-150
                      ${rightOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        >
          {/* Header */}
          <div className="px-3 py-2.5 border-b border-neutral-700 shrink-0 flex items-center gap-2">
            <button
              className={tabBtnCls}
              title="Collapse Surfaces panel"
              onClick={() => setRightOpen(false)}
            >
              ›
            </button>
            <h1 className="text-white font-semibold text-xs tracking-widest uppercase flex-1">
              OLS Calculator
            </h1>
            <ExportButton />
          </div>

          {/* Save current session */}
          <SaveProjectBar classification={cls} code={code} arpElevation={arpElevation} />

          {/* Saved projects list */}
          <ProjectsDrawer />

          {/* RUNWAY section label */}
          <div className="px-3 pt-2.5 pb-1 shrink-0">
            <p className="text-[9px] font-semibold text-neutral-500 uppercase tracking-widest">Runway</p>
          </div>

          {/* Classification + Code */}
          <div className="px-3 pb-2.5 border-b border-neutral-700 space-y-2 shrink-0">
            <div className="space-y-1">
              <label className="text-[10px] text-neutral-500 uppercase">Classification</label>
              <select
                value={cls}
                onChange={(e) => setCls(e.target.value as RunwayClassification)}
                className="w-full bg-neutral-800 border border-neutral-600 rounded-sm px-2 py-1.5 text-xs text-neutral-200
                           focus:outline-hidden focus:border-blue-500"
              >
                {CLASSIFICATIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[10px] text-neutral-500 uppercase shrink-0">Code</label>
              <div className="flex rounded-sm overflow-hidden border border-neutral-600">
                {CODES.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCode(c)}
                    className={`flex-1 px-3 py-1 text-xs transition-colors ${
                      code === c
                        ? 'bg-blue-600 text-white'
                        : 'bg-neutral-800 text-neutral-400 hover:bg-neutral-700'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* SURFACES section label */}
          <div className="px-3 pt-2 pb-0.5 shrink-0 flex items-center gap-2">
            <p className="text-[9px] font-semibold text-neutral-500 uppercase tracking-widest">Surfaces</p>
            {calculatedCount > 0 && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-green-500/20 text-green-400 text-[9px] font-bold leading-none">
                {calculatedCount}
              </span>
            )}
          </div>

          {/* Surface tabs + forms */}
          {loading && (
            <div className="flex-1 flex items-center justify-center text-xs text-neutral-600">
              Loading ICAO rules…
            </div>
          )}
          {!loading && rules && (
            <SurfacePanel rules={rules} cls={cls} code={code} />
          )}
          {!loading && !rules && (
            <div className="flex-1 flex items-center justify-center text-xs text-red-500 p-4 text-center">
              Failed to load ICAO rules. Is the backend running on port 3001?
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
