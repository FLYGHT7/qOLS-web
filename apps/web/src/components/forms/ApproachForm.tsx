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

export default function ApproachForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const a = rules.approach


  const [p, setP] = useState({
    approachWidthM:           a.width_m[cls][code],
    thresholdOffsetM:         a.threshold_offset_m[cls][code],  // from ICAO rules, not shown
    divergencePct:            a.divergence_pct[cls][code],       // from ICAO rules, not shown
    firstSectionLengthM:      a.L1_m[cls][code],
    firstSectionSlopePct:     a.slope1_pct[cls][code],           // from ICAO rules, not shown
    secondSectionLengthM:     a.L2_m[cls][code],
    secondSectionSlopePct:    a.slope2_pct[cls][code],           // from ICAO rules, not shown
    horizontalSectionLengthM: a.LH_m[cls][code],
  })

  const set = <K extends keyof typeof p>(k: K, v: number) => setP((prev) => ({ ...prev, [k]: v }))

  function calculate() {
    if (!hasRunway) return
    void runCalculation('approach', { runway: landingRunway(runway), ...p })
  }

  return (
    <div className="space-y-2">
      <NumInput label="Width App" value={p.approachWidthM} unit="m" onChange={(v) => set('approachWidthM', v)} />
      <ElevationFields runway={runway} hasRunway={hasRunway} show={['start', 'end', 'arp']} />
      <hr className="border-neutral-800" />
      <NumInput label="L1" value={p.firstSectionLengthM} unit="m" onChange={(v) => set('firstSectionLengthM', v)} />
      <NumInput label="L2" value={p.secondSectionLengthM} unit="m" onChange={(v) => set('secondSectionLengthM', v)} />
      <NumInput label="LH" value={p.horizontalSectionLengthM} unit="m" onChange={(v) => set('horizontalSectionLengthM', v)} />
      <CalculateButton type="approach" missing={missingElevations(runway, ['start', 'end', 'arp'])} disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
