import { useGeometryLayerStore } from '@/store/geometryLayerStore'
import { useSurfaceStore } from '@/store/surfaceStore'
import type { SurfaceType } from '@/types/surfaces'

const SURFACE_META: Record<SurfaceType, { label: string; color: string }> = {
  approach:               { label: 'Approach Surface',        color: '#3b82f6' },
  conical:                { label: 'Conical',                 color: '#f59e0b' },
  innerHorizontal:        { label: 'Inner Horizontal',        color: '#10b981' },
  innerHorizontalConical: { label: 'Inner Horiz. + Conical',  color: '#06b6d4' },
  ofz:                    { label: 'OFZ',                     color: '#ef4444' },
  outerHorizontal:        { label: 'Outer Horizontal',        color: '#6366f1' },
  takeOff:                { label: 'Take-Off Surface',        color: '#8b5cf6' },
  transitional:           { label: 'Transitional Surface',    color: '#f97316' },
}

export default function LayerList() {
  const { runways, thresholds, selectedRunwayId, selectedThresholdId, selectRunway, selectThreshold, removeRunway, removeThreshold } =
    useGeometryLayerStore()
  const { results, visibility, toggleVisibility, clearResults } = useSurfaceStore()

  const calculatedSurfaces = (Object.keys(results) as SurfaceType[]).filter(
    (k) => results[k] && results[k]!.length > 0,
  )

  const hasAnything = runways.length > 0 || thresholds.length > 0 || calculatedSurfaces.length > 0
  if (!hasAnything) return null

  return (
    <div className="border-t border-neutral-700 shrink-0">
      <p className="px-3 pt-2 pb-1 text-[10px] text-neutral-500 uppercase tracking-wide">Layers</p>

      <div className="max-h-[220px] overflow-y-auto px-2 pb-2 space-y-0.5">
        {/* ── Drawn runway features ─────────────────────────────────── */}
        {runways.map((r) => (
          <FeatureRow
            key={r.id}
            selected={r.id === selectedRunwayId}
            onSelect={() => selectRunway(r.id)}
            onDelete={() => removeRunway(r.id)}
            icon={
              <svg width="16" height="10" viewBox="0 0 16 10" className="shrink-0">
                <line x1="0" y1="2.5" x2="16" y2="2.5" stroke="currentColor" strokeWidth="1.5" />
                <line x1="0" y1="7.5" x2="16" y2="7.5" stroke="currentColor" strokeWidth="1.5" />
              </svg>
            }
            label={r.name}
          />
        ))}

        {/* ── Drawn threshold features ──────────────────────────────── */}
        {thresholds.map((t) => (
          <FeatureRow
            key={t.id}
            selected={t.id === selectedThresholdId}
            onSelect={() => selectThreshold(t.id)}
            onDelete={() => removeThreshold(t.id)}
            icon={
              <svg width="16" height="10" viewBox="0 0 16 10" className="shrink-0">
                <circle cx="8" cy="5" r="3.5" stroke="currentColor" strokeWidth="1.5" fill="none" />
              </svg>
            }
            label={t.name}
          />
        ))}

        {/* ── Divider if both input and surface features exist ─────── */}
        {(runways.length > 0 || thresholds.length > 0) && calculatedSurfaces.length > 0 && (
          <div className="my-1 border-t border-neutral-800" />
        )}

        {/* ── Calculated OLS surfaces ───────────────────────────────── */}
        {calculatedSurfaces.map((type) => {
          const { label, color } = SURFACE_META[type]
          const visible = visibility[type] ?? true
          return (
            <div
              key={type}
              className="flex items-center gap-2 px-2 py-1 rounded-sm hover:bg-neutral-800 group"
            >
              <span
                className="w-3 h-3 rounded-xs shrink-0 border border-white/20"
                style={{ backgroundColor: color }}
              />
              <span className={`flex-1 text-[11px] truncate ${visible ? 'text-neutral-200' : 'text-neutral-600'}`}>
                {label}
              </span>
              <button
                onClick={() => toggleVisibility(type)}
                title={visible ? 'Hide' : 'Show'}
                className="text-neutral-600 hover:text-neutral-300 transition-colors text-[11px] px-0.5"
              >
                {visible ? '◉' : '○'}
              </button>
              <button
                onClick={() => clearResults(type)}
                className="text-neutral-600 hover:text-red-400 transition-colors text-[10px] px-0.5"
              >
                ✕
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function FeatureRow({
  selected, onSelect, onDelete, icon, label,
}: {
  selected: boolean
  onSelect: () => void
  onDelete: () => void
  icon: React.ReactNode
  label: string
}) {
  return (
    <div
      onClick={onSelect}
      className={`flex items-center gap-2 px-2 py-1 rounded-sm cursor-pointer transition-colors ${
        selected ? 'bg-neutral-700 text-neutral-100' : 'hover:bg-neutral-800 text-neutral-400'
      }`}
    >
      {icon}
      <span className="flex-1 text-[11px] truncate">{label}</span>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete() }}
        className="text-neutral-600 hover:text-red-400 transition-colors text-[10px] px-0.5"
      >
        ✕
      </button>
    </div>
  )
}
