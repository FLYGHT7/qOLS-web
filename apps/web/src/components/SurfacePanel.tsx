import { ChevronDown, Eye, EyeOff, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { RunwayInput } from '@ols/geometry'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import { SURFACE_LABELS, SURFACE_TYPES, type SurfaceType } from '@/types/surfaces'
import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { layerStyles } from '@/map/layerStyles'
import ApproachForm from './forms/ApproachForm'
import ConicalForm from './forms/ConicalForm'
import InnerHorizontalForm from './forms/InnerHorizontalForm'
import InnerHConicalForm from './forms/InnerHConicalForm'
import TakeOffForm from './forms/TakeOffForm'
import TransitionalForm from './forms/TransitionalForm'
import OFZForm from './forms/OFZForm'
import OuterHorizontalForm from './forms/OuterHorizontalForm'

const EMPTY_RUNWAY: RunwayInput = {
  centerlineStart:    { x: 0, y: 0, z: 0 },
  centerlineEnd:      { x: 0, y: 1000, z: 0 },
  threshold:          { x: 0, y: 0, z: 2548.0 },
  runwayEndElevation: 2546.5,
  arpElevation:       2548.0,
  direction:          0,
}

// SURFACE_LABELS also names the surfaces in the exported GeoJSON, so only the UI spells this one out.
const TITLES: Record<SurfaceType, string> = {
  ...SURFACE_LABELS,
  innerHorizontalConical: 'Inner Horizontal + Conical',
  ofz: 'Obstacle Free Zone (OFZ)',
}

interface Props {
  rules: IcaoRuleSet
  cls: RunwayClassification
  code: AerodromeCode
}

/** The eight surfaces: one row each (form, visibility, removal), which doubles as the map legend. */
export default function SurfacePanel({ rules, cls, code }: Props) {
  const activeSurface = useSurfaceStore((s) => s.activeSurface)
  const setActiveSurface = useSurfaceStore((s) => s.setActiveSurface)
  const clearResults = useSurfaceStore((s) => s.clearResults)
  const toggleVisibility = useSurfaceStore((s) => s.toggleVisibility)
  const results = useSurfaceStore((s) => s.results)
  const visibility = useSurfaceStore((s) => s.visibility)
  const runwayInput = useLayerStore((s) => s.runwayInput)
  const [expanded, setExpanded] = useState(true)

  const runway: RunwayInput = runwayInput ?? EMPTY_RUNWAY
  // Key forces form remount (state reset) when classification, code or the loaded elevations change.
  const formKey = [cls, code, runway.threshold.z, runway.runwayEndElevation, runway.arpElevation].join('-')
  const hasRunway = !!runwayInput
  const hasResults = SURFACE_TYPES.some((t) => results[t]?.length)

  function form(type: SurfaceType) {
    const props = { runway, hasRunway, rules, cls, code }
    switch (type) {
      case 'approach':               return <ApproachForm {...props} />
      case 'conical':                return <ConicalForm {...props} />
      case 'innerHorizontal':        return <InnerHorizontalForm {...props} />
      case 'innerHorizontalConical': return <InnerHConicalForm {...props} />
      case 'ofz':                    return <OFZForm {...props} />
      case 'outerHorizontal':        return <OuterHorizontalForm runway={runway} hasRunway={hasRunway} />
      case 'takeOff':                return <TakeOffForm runway={runway} hasRunway={hasRunway} code={code} />
      case 'transitional':           return <TransitionalForm {...props} />
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!hasRunway && (
        <p className="border-b border-neutral-800 px-3 py-2 text-xs text-amber-300">
          Add a runway to enable calculation.
        </p>
      )}

      <ul className="min-h-0 flex-1 overflow-y-auto">
        {SURFACE_TYPES.map((type) => {
          const open = expanded && activeSurface === type
          const calculated = !!results[type]?.length
          const visible = visibility[type] ?? true
          const style = layerStyles[type]
          return (
            <li key={type} className={`border-b border-neutral-800 ${open ? 'bg-neutral-800/40' : ''}`}>
              <div className="flex items-center gap-1 pr-2">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => { setActiveSurface(type); setExpanded(!open) }}
                  className="flex min-h-10 min-w-0 flex-1 items-center gap-2 pl-3 text-left hover:bg-neutral-800"
                >
                  <ChevronDown
                    aria-hidden
                    className={`size-3.5 shrink-0 text-neutral-400 transition-transform ${open ? '' : '-rotate-90'}`}
                  />
                  {/* Filled swatch = on the map; outline only = not calculated yet. */}
                  <span
                    aria-hidden
                    className="size-3 shrink-0 rounded-xs border"
                    style={{
                      borderColor: style['fill-outline-color'],
                      backgroundColor: calculated && visible ? style['fill-color'] : 'transparent',
                    }}
                  />
                  <span className={`text-xs ${calculated ? 'font-semibold text-neutral-100' : 'text-neutral-300'}`}>
                    {TITLES[type]}
                  </span>
                </button>
                {calculated && (
                  <>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => toggleVisibility(type)}
                      aria-label={`${visible ? 'Hide' : 'Show'} ${TITLES[type]}`}
                      title={visible ? 'Hide on map' : 'Show on map'}
                    >
                      {visible ? <Eye className="size-4" /> : <EyeOff className="size-4 text-neutral-500" />}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => clearResults(type)}
                      aria-label={`Remove ${TITLES[type]}`}
                      title="Remove from map"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </>
                )}
              </div>
              {open && <div key={formKey} className="space-y-3 px-3 pt-1 pb-3">{form(type)}</div>}
            </li>
          )
        })}
      </ul>

      <div className="shrink-0 border-t border-neutral-800 p-3">
        <button type="button" onClick={() => clearResults()} disabled={!hasResults} className="btn w-full">
          Clear all surfaces
        </button>
      </div>
    </div>
  )
}
