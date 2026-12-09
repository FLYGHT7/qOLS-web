import { useSurfaceStore } from '@/store/surfaceStore'
import { layerStyles, LAYER_ORDER } from '@/map/layerStyles'
import type { SurfaceType } from '@/types/surfaces'

const LABELS: Record<SurfaceType, string> = {
  approach:               'Approach',
  conical:                'Conical',
  innerHorizontal:        'Inner Horizontal',
  innerHorizontalConical: 'IH + Conical',
  ofz:                    'OFZ',
  outerHorizontal:        'Outer Horizontal',
  takeOff:                'Take-Off',
  transitional:           'Transitional',
}

export default function MapLegend() {
  const { results, visibility, toggleVisibility } = useSurfaceStore()
  const active = LAYER_ORDER.filter((t) => results[t]?.length)

  if (active.length === 0) return null

  return (
    <div className="absolute bottom-6 left-14 z-10">
      <div className="bg-neutral-900/90 backdrop-blur-sm border border-neutral-700 rounded-lg px-2.5 py-2">
        <p className="text-[9px] font-semibold text-neutral-500 uppercase tracking-wider mb-1.5">
          Active Surfaces
        </p>
        <div className="space-y-1">
          {active.map((type) => {
            const visible = visibility[type] ?? true
            const style = layerStyles[type]
            return (
              <button
                key={type}
                onClick={() => toggleVisibility(type)}
                title={visible ? 'Hide surface' : 'Show surface'}
                className={`flex items-center gap-2 w-full text-left rounded-sm px-1 py-0.5
                            hover:bg-neutral-800 transition-colors
                            ${visible ? '' : 'opacity-40'}`}
              >
                <span
                  className="w-3 h-3 rounded-xs shrink-0"
                  style={{
                    backgroundColor: style['fill-color'],
                    boxShadow: `0 0 0 1px ${style['fill-outline-color']}`,
                  }}
                />
                <span className="text-[10px] text-neutral-200 whitespace-nowrap">
                  {LABELS[type]}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
