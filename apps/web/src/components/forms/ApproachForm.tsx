import { useState } from 'react'
import NumInput from '@/components/NumInput'
import { landingRunway, type RunwayInput } from '@ols/geometry'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import { useSurfaceStore } from '@/store/surfaceStore'
import CalculateButton from '@/components/CalculateButton'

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

  const [z0, setZ0] = useState(runway.threshold.z)
  const [ze, setZe] = useState(runway.runwayEndElevation)
  const [arph, setArph] = useState(runway.arpElevation)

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
    const rwy = {
      ...runway,
      threshold: { ...runway.threshold, z: z0 },
      runwayEndElevation: ze,
      arpElevation: arph,
    }
    void runCalculation('approach', { runway: landingRunway(rwy), ...p })
  }

  return (
    <div className="space-y-2">
      <NumInput label="Width App" value={p.approachWidthM} unit="m" onChange={(v) => set('approachWidthM', v)} />
      <NumInput label="Z0 (start)" value={z0} unit="m" step={0.1} onChange={setZ0} />
      <NumInput label="ZE (end)" value={ze} unit="m" step={0.1} onChange={setZe} />
      <NumInput label="ARPH" value={arph} unit="m" step={0.1} onChange={setArph} />
      <hr className="border-neutral-800" />
      <NumInput label="L1" value={p.firstSectionLengthM} unit="m" onChange={(v) => set('firstSectionLengthM', v)} />
      <NumInput label="L2" value={p.secondSectionLengthM} unit="m" onChange={(v) => set('secondSectionLengthM', v)} />
      <NumInput label="LH" value={p.horizontalSectionLengthM} unit="m" onChange={(v) => set('horizontalSectionLengthM', v)} />
      <CalculateButton type="approach" disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
