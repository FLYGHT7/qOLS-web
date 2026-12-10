import { useState } from 'react'
import NumInput from '@/components/NumInput'
import { landingRunway, type RunwayInput } from '@ols/geometry'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import { useSurfaceStore } from '@/store/surfaceStore'
import CalculateButton from '@/components/CalculateButton'
import ElevationFields from '@/components/ElevationFields'
import { missingElevations } from '@/lib/elevations'

interface Props {
  runway: RunwayInput
  hasRunway: boolean
  rules: IcaoRuleSet
  cls: RunwayClassification
  code: AerodromeCode
}

export default function TransitionalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)


  const [p, setP] = useState({
    approachWidthM:        rules.approach.width_m[cls][code],
    approachSlopePct:      rules.approach.slope1_pct[cls][code],       // from ICAO rules, not shown
    approachDivergencePct: rules.approach.divergence_pct[cls][code],   // from ICAO rules, not shown
    transitionSlopePct:    rules.transitional.slope_pct[cls][code],
  })

  const set = <K extends keyof typeof p>(k: K, v: number) => setP((prev) => ({ ...prev, [k]: v }))

  function calculate() {
    if (!hasRunway) return
    void runCalculation('transitional', { runway: landingRunway(runway), ...p })
  }

  return (
    <div className="space-y-2">
      <ElevationFields runway={runway} hasRunway={hasRunway} show={['start', 'end', 'arp']} />
      <hr className="border-neutral-800" />
      <NumInput label="Width App" value={p.approachWidthM} unit="m" onChange={(v) => set('approachWidthM', v)} />
      <NumInput label="Slope" value={p.transitionSlopePct} unit="%" step={0.1} onChange={(v) => set('transitionSlopePct', v)} />
      <CalculateButton type="transitional" missing={missingElevations(runway, ['start', 'end', 'arp'])} disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
