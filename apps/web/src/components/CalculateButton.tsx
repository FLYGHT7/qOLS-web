import { useSurfaceStore } from '@/store/surfaceStore'
import type { SurfaceType } from '@/types/surfaces'
import { layersOf } from '@/lib/layers'

interface Props {
  type: SurfaceType
  disabled: boolean
  onClick: () => void
  label?: string
  /** Elevations still to be typed; the button stays disabled while there are any. */
  missing?: string[]
}

/** Submit button of a surface form, with its running and failed states. */
export default function CalculateButton({ type, disabled, onClick, label = 'Calculate', missing = [] }: Props) {
  const pending = useSurfaceStore((s) => !!s.pending[type])
  const error = useSurfaceStore((s) => s.errors[type])
  const count = useSurfaceStore((s) => layersOf(s.results, type).length)
  const requestNewLayer = useSurfaceStore((s) => s.requestNewLayer)
  const blocked = disabled || pending || missing.length > 0
  return (
    <>
      {!disabled && missing.length > 0 && (
        <p className="text-xs text-amber-300">Enter {missing.join(', ')} to calculate.</p>
      )}
      <button type="button" onClick={onClick} disabled={blocked} className="btn btn-primary mt-1 w-full">
        {pending ? 'Calculating…' : count > 1 ? `Update result ${count}` : label}
      </button>
      {count > 0 && (
        <button type="button" className="btn w-full" disabled={blocked} onClick={() => { requestNewLayer(); onClick() }}>
          Add as new result
        </button>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-300">
          Calculation failed: {error}. Check the values above and try again.
        </p>
      )}
    </>
  )
}
