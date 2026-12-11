import { PanelLeft, PanelRight } from 'lucide-react'
import { lazy, Suspense, useState, type CSSProperties } from 'react'
import RunwayPanel from '@/components/RunwayPanel'
import RunwaySummary from '@/components/RunwaySummary'
import SurfacePanel from '@/components/SurfacePanel'
import SaveProjectBar from '@/components/SaveProjectBar'
import ProjectsDrawer from '@/components/ProjectsDrawer'
import ExportButton from '@/components/ExportButton'
import NewProjectButton from '@/components/NewProjectButton'
import { useIcaoRules } from '@/hooks/useIcaoRules'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useDrawStore } from '@/store/drawStore'
import { useLayerStore } from '@/store/layerStore'
import { useSurfaceStore } from '@/store/surfaceStore'
import type { RunwayClassification, AerodromeCode } from '@/types/api'

// Cesium is ~4 MB: load it in its own chunk so the panels render before the map engine arrives.
const MapView = lazy(() => import('@/map/MapView'))

type Side = 'left' | 'right'

export default function App() {
  const { rules, loading } = useIcaoRules()
  const [cls, setCls] = useState<RunwayClassification>('Precision Approach CAT I')
  const [code, setCode] = useState<AerodromeCode>('4')
  const [direction, setDirection] = useState<0 | -1>(0)
  /** Remounts both panels so a new project starts with default form values. */
  const [session, setSession] = useState(0)
  const setRunwayInput = useLayerStore((s) => s.setRunwayInput)
  const runwayInput = useLayerStore((s) => s.runwayInput)
  const drawing = useDrawStore((s) => s.mode !== 'none')
  const calculatedCount = useSurfaceStore((s) => Object.values(s.results).filter((r) => r?.length).length)

  // Wide screens dock both panels; narrower ones show one at a time over the map.
  const narrow = useMediaQuery('(max-width: 1099px)')
  const [docked, setDocked] = useState({ left: true, right: true })
  const [overlay, setOverlay] = useState<Side | null>('left')

  // While drawing on a narrow screen the panel steps aside so the map can be clicked.
  const isOpen = (side: Side) => (narrow ? overlay === side && !drawing : docked[side])
  function toggle(side: Side) {
    if (narrow) setOverlay(overlay === side ? null : side)
    else setDocked({ ...docked, [side]: !docked[side] })
  }

  function handleDirectionChange(d: 0 | -1) {
    setDirection(d)
    if (runwayInput) setRunwayInput({ ...runwayInput, direction: d })
  }

  // Panels stay mounted when closed: unmounting them would drop typed values and the runway.
  const panelCls = (side: Side, width: string) =>
    `${isOpen(side) ? 'flex' : 'hidden'} ${width} glass absolute top-18 bottom-2 z-30 flex-col overflow-hidden rounded-3xl ` +
    (side === 'left' ? 'left-2' : 'right-2') +
    (narrow ? ' max-w-[calc(100%-3rem)]' : '')

  // Space the docked panels take from the map: its controls and credits move out of the way.
  const inset = (side: Side, rem: number) => (!narrow && docked[side] ? `${rem + 1}rem` : '0.5rem')
  const insets = { '--map-left': inset('left', 18), '--map-right': inset('right', 20) } as CSSProperties

  const panelToggle = (side: Side, name: string, Icon: typeof PanelLeft) => (
    <button
      type="button"
      className="btn btn-ghost"
      aria-expanded={isOpen(side)}
      aria-label={`${isOpen(side) ? 'Hide' : 'Show'} ${name} panel`}
      title={`${isOpen(side) ? 'Hide' : 'Show'} ${name} panel`}
      onClick={() => toggle(side)}
    >
      <Icon aria-hidden className="size-4" />
      <span className="hidden lg:inline">{name}</span>
    </button>
  )

  return (
    <div className="relative h-full w-full bg-neutral-950 text-neutral-100" style={insets}>
      <header className="glass absolute inset-x-2 top-2 z-40 flex h-14 items-center gap-1 rounded-full px-3">
        {panelToggle('left', 'Runway', PanelLeft)}
        <h1 className="mx-2 hidden text-sm font-semibold whitespace-nowrap sm:block">OLS Calculator</h1>
        <NewProjectButton onReset={() => { setSession((n) => n + 1); setDirection(0) }} />
        <SaveProjectBar classification={cls} code={code} arpElevation={Number.isFinite(runwayInput?.arpElevation) ? runwayInput!.arpElevation : 0} />
        <RunwaySummary cls={cls} code={code} />
        <div className="ml-auto flex items-center gap-1">
          <ProjectsDrawer />
          <ExportButton />
          {panelToggle('right', 'Surfaces', PanelRight)}
        </div>
      </header>

      <main className="absolute inset-0">
        <aside aria-label="Runway" className={panelCls('left', 'w-72')}>
          <h2 className="panel-title shrink-0 border-b border-white/10 px-4 py-3">Runway</h2>
          <RunwayPanel
            key={session}
            direction={direction}
            onDirectionChange={handleDirectionChange}
            onDetectDirection={setDirection}
            cls={cls}
            onClsChange={setCls}
            code={code}
            onCodeChange={setCode}
          />
        </aside>

        <Suspense
          fallback={<div className="hint grid h-full place-items-center">Loading map…</div>}
        >
          <MapView className="h-full w-full" />
        </Suspense>

        <aside aria-label="Surfaces" className={panelCls('right', 'w-80')}>
          <div className="flex shrink-0 items-baseline justify-between border-b border-white/10 px-4 py-3">
            <h2 className="panel-title">Surfaces</h2>
            <p className="hint tabular-nums">{calculatedCount} calculated</p>
          </div>
          {loading && <p className="hint p-3">Loading ICAO rules…</p>}
          {!loading && rules && <SurfacePanel key={session} rules={rules} cls={cls} code={code} />}
          {!loading && !rules && (
            <p role="alert" className="p-3 text-xs text-red-300">
              Could not load the ICAO rules. Check that the API is running and reload the page.
            </p>
          )}
        </aside>
      </main>
    </div>
  )
}
