import { runwaySummary } from '@/lib/runwaySummary'
import { useLayerStore } from '@/store/layerStore'
import type { AerodromeCode, RunwayClassification } from '@/types/api'

const SHORT: Record<RunwayClassification, string> = {
  'Non-instrument': 'Non-instrument',
  'Non-precision approach': 'Non-precision',
  'Precision Approach CAT I': 'CAT I',
  'Precision Approach CAT II or III': 'CAT II/III',
}

/** The runway being studied, always in sight in the top bar. */
export default function RunwaySummary({ cls, code }: { cls: RunwayClassification; code: AerodromeCode }) {
  const runway = useLayerStore((s) => s.runwayInput)
  const wkid = useLayerStore((s) => s.spatialReferenceWkid)
  const source = useLayerStore((s) => s.runwaySource)
  if (!runway) return null
  const { lengthM, bearingDeg } = runwaySummary(runway, wkid)
  const landing = source?.idents[runway.direction === 0 ? 0 : 1]

  return (
    <p className="mx-3 hidden min-w-0 truncate text-xs text-neutral-300 tabular-nums xl:block">
      <strong className="font-semibold text-neutral-100">
        {source ? `${source.icao} RWY ${landing}` : 'Runway'}
      </strong>
      {` · ${SHORT[cls]} · code ${code} · ${lengthM.toLocaleString('en-US')} m · ${String(bearingDeg).padStart(3, '0')}°`}
    </p>
  )
}
