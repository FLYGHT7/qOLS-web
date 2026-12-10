import { useSurfaceStore } from '@/store/surfaceStore'
import type { SurfaceType } from '@/types/surfaces'

interface Props {
  type: SurfaceType
  disabled: boolean
  onClick: () => void
  label?: string
}

/** Submit button of a surface form, with its running and failed states. */
export default function CalculateButton({ type, disabled, onClick, label = 'Calculate' }: Props) {
  const pending = useSurfaceStore((s) => !!s.pending[type])
  const error = useSurfaceStore((s) => s.errors[type])
  return (
    <>
      <button type="button" onClick={onClick} disabled={disabled || pending} className="btn btn-primary mt-1 w-full">
        {pending ? 'Calculating…' : label}
      </button>
      {error && (
        <p role="alert" className="text-xs text-red-300">
          Calculation failed: {error}. Check the values above and try again.
        </p>
      )}
    </>
  )
}
