import type { RunwayInput } from '@/geometry/types'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import type { SurfaceType } from '@/types/surfaces'
import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { layerStyles } from '@/map/layerStyles'

const EMPTY_RUNWAY: RunwayInput = {
  centerlineStart:    { x: 0, y: 0, z: 0 },
  centerlineEnd:      { x: 0, y: 1000, z: 0 },
  threshold:          { x: 0, y: 0, z: 2548.0 },
  runwayEndElevation: 2546.5,
  arpElevation:       2548.0,
  direction:          0,
}
import ApproachForm from './forms/ApproachForm'
import ConicalForm from './forms/ConicalForm'
import InnerHorizontalForm from './forms/InnerHorizontalForm'
import InnerHConicalForm from './forms/InnerHConicalForm'
import TakeOffForm from './forms/TakeOffForm'
import TransitionalForm from './forms/TransitionalForm'
import OFZForm from './forms/OFZForm'
import OuterHorizontalForm from './forms/OuterHorizontalForm'

const TABS: { type: SurfaceType; label: string }[] = [
  { type: 'approach',               label: 'APP'  },
  { type: 'conical',                label: 'CON'  },
  { type: 'innerHorizontal',        label: 'IH'   },
  { type: 'innerHorizontalConical', label: 'IH+C' },
  { type: 'ofz',                    label: 'OFZ'  },
  { type: 'outerHorizontal',        label: 'OH'   },
  { type: 'takeOff',                label: 'T/O'  },
  { type: 'transitional',           label: 'TRN'  },
]

interface Props {
  rules: IcaoRuleSet
  cls: RunwayClassification
  code: AerodromeCode
}

export default function SurfacePanel({ rules, cls, code }: Props) {
  const activeSurface = useSurfaceStore((s) => s.activeSurface)
  const setActiveSurface = useSurfaceStore((s) => s.setActiveSurface)
  const clearResults = useSurfaceStore((s) => s.clearResults)
  const results = useSurfaceStore((s) => s.results)
  const runwayInput = useLayerStore((s) => s.runwayInput)

  // Key forces form remount (state reset) when classification or code changes
  const formKey = `${cls}-${code}`

  const runway: RunwayInput = runwayInput ?? EMPTY_RUNWAY
  const hasRunway = !!runwayInput

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Tab bar */}
      <div className="flex border-b border-neutral-700 overflow-x-auto shrink-0">
        {TABS.map(({ type, label }) => {
          const isActive = activeSurface === type
          const hasResult = !!results[type]?.length
          const dotColor = layerStyles[type]['fill-outline-color']
          return (
            <button
              key={type}
              onClick={() => setActiveSurface(type)}
              className={`px-2.5 py-2 text-xs font-medium whitespace-nowrap transition-colors border-b-2 -mb-px ${
                isActive
                  ? 'border-blue-500 text-white'
                  : 'border-transparent text-neutral-500 hover:text-neutral-300'
              }`}
            >
              <span className="flex items-center gap-1">
                <span
                  className="inline-block w-1.5 h-1.5 rounded-full shrink-0 transition-opacity"
                  style={{
                    backgroundColor: dotColor,
                    opacity: hasResult ? 1 : 0.25,
                  }}
                />
                {label}
              </span>
            </button>
          )
        })}
      </div>

      {/* Form area */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {!hasRunway && (
          <p className="text-[10px] text-amber-500/70 text-center py-1">
            Draw and confirm a runway to enable calculation
          </p>
        )}
        <div key={formKey}>
          {activeSurface === 'approach' && (
            <ApproachForm runway={runway} hasRunway={hasRunway} rules={rules} cls={cls} code={code} />
          )}
          {activeSurface === 'conical' && (
            <ConicalForm runway={runway} hasRunway={hasRunway} rules={rules} cls={cls} code={code} />
          )}
          {activeSurface === 'innerHorizontal' && (
            <InnerHorizontalForm runway={runway} hasRunway={hasRunway} rules={rules} cls={cls} code={code} />
          )}
          {activeSurface === 'innerHorizontalConical' && (
            <InnerHConicalForm runway={runway} hasRunway={hasRunway} rules={rules} cls={cls} code={code} />
          )}
          {activeSurface === 'ofz' && (
            <OFZForm runway={runway} hasRunway={hasRunway} rules={rules} cls={cls} code={code} />
          )}
          {activeSurface === 'outerHorizontal' && (
            <OuterHorizontalForm runway={runway} hasRunway={hasRunway} />
          )}
          {activeSurface === 'takeOff' && (
            <TakeOffForm runway={runway} hasRunway={hasRunway} code={code} />
          )}
          {activeSurface === 'transitional' && (
            <TransitionalForm runway={runway} hasRunway={hasRunway} rules={rules} cls={cls} code={code} />
          )}
        </div>

        {/* Clear all */}
        <button
          onClick={() => clearResults()}
          className="w-full bg-neutral-700 hover:bg-neutral-600 text-neutral-400 text-xs py-1.5 rounded-sm transition-colors"
        >
          Clear all surfaces
        </button>
      </div>
    </div>
  )
}
