import { ChevronDown, Eye, EyeOff, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { RunwayInput } from '@ols/geometry'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import { SURFACE_LABELS, SURFACE_TYPES, type SurfaceType } from '@/types/surfaces'
import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { layerStyles } from '@/map/layerStyles'
import { layersOf, numberOf, type LayerId } from '@/lib/layers'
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
  threshold:          { x: 0, y: 0, z: NaN },
  runwayEndElevation: NaN,
  arpElevation:       NaN,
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
  const clearSurface = useSurfaceStore((s) => s.clearSurface)
  const toggleVisibility = useSurfaceStore((s) => s.toggleVisibility)
  const setSurfaceVisibility = useSurfaceStore((s) => s.setSurfaceVisibility)
  const meta = useSurfaceStore((s) => s.meta)
  const setNote = useSurfaceStore((s) => s.setNote)
  const penetration = useSurfaceStore((s) => s.penetration)
  const results = useSurfaceStore((s) => s.results)
  const visibility = useSurfaceStore((s) => s.visibility)
  const runwayInput = useLayerStore((s) => s.runwayInput)
  const [expanded, setExpanded] = useState(true)

  const runway: RunwayInput = runwayInput ?? EMPTY_RUNWAY
  // Key forces form remount (state reset) when classification or code changes.
  const formKey = `${cls}-${code}`
  const hasRunway = !!runwayInput
  const hasResults = SURFACE_TYPES.some((t) => layersOf(results, t).length)

  const note = `${cls.replace('Precision Approach ', '')} · code ${code} · THR ${runway.direction === 0 ? '1 → 2' : '2 → 1'}`
  useEffect(() => setNote(note), [note, setNote])

  function terrainNote(id: LayerId) {
    const p = penetration[id]
    if (!p || p.features !== results[id]) return null
    return p.maxOverM > 0
      ? <span className="block text-xs text-red-300">Terrain above: up to +{p.maxOverM} m</span>
      : <span className="hint block">No terrain above it</span>
  }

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
          const layers = layersOf(results, type)
          const calculated = layers.length > 0
          const visible = layers.some((id) => visibility[id] ?? true)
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
                      onClick={() => setSurfaceVisibility(type, !visible)}
                      aria-label={`${visible ? 'Hide' : 'Show'} ${TITLES[type]}`}
                      title={visible ? 'Hide on map' : 'Show on map'}
                    >
                      {visible ? <Eye className="size-4" /> : <EyeOff className="size-4 text-neutral-500" />}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      onClick={() => clearSurface(type)}
                      aria-label={`Remove ${TITLES[type]}`}
                      title="Remove from map"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </>
                )}
              </div>
              {layers.length === 1 && <div className="pb-1.5 pl-9">{terrainNote(layers[0])}</div>}
              {layers.length > 1 && (
                <ul aria-label={`${TITLES[type]} results`} className="pb-1 pl-9 pr-2">
                  {layers.map((id) => {
                    const shown = visibility[id] ?? true
                    const name = `${TITLES[type]} ${numberOf(id)}`
                    return (
                      <li key={id} className="flex items-center gap-1">
                        <span className="hint min-w-0 flex-1">{numberOf(id)}. {meta[id]?.note}{terrainNote(id)}</span>
                        <button type="button" className="btn btn-ghost btn-icon" onClick={() => toggleVisibility(id)}
                          aria-label={`${shown ? 'Hide' : 'Show'} ${name}`}>
                          {shown ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5 text-neutral-500" />}
                        </button>
                        <button type="button" className="btn btn-ghost btn-icon" onClick={() => clearResults(id)}
                          aria-label={`Remove ${name}`}>
                          <Trash2 className="size-3.5" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
              {open && <div key={formKey} className="space-y-3 px-3 pt-1 pb-3">{form(type)}</div>}
            </li>
          )
        })}
      </ul>

      <div className="shrink-0 space-y-2 border-t border-neutral-800 p-3">
        {hasResults && <p className="hint">Red on the map: terrain higher than a surface (map terrain, ±20 m).</p>}
        <button type="button" onClick={() => clearResults()} disabled={!hasResults} className="btn w-full">
          Clear all surfaces
        </button>
      </div>
    </div>
  )
}
