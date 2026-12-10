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

export default function TransitionalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)

  const [z0, setZ0] = useState(runway.threshold.z)
  const [ze, setZe] = useState(runway.runwayEndElevation)
  const [arph, setArph] = useState(runway.arpElevation)

  const [p, setP] = useState({
    approachWidthM:        rules.approach.width_m[cls][code],
    approachSlopePct:      rules.approach.slope1_pct[cls][code],       // from ICAO rules, not shown
    approachDivergencePct: rules.approach.divergence_pct[cls][code],   // from ICAO rules, not shown
    transitionSlopePct:    rules.transitional.slope_pct[cls][code],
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
    void runCalculation('transitional', { runway: landingRunway(rwy), ...p })
  }

  return (
    <div className="space-y-2">
      <NumInput label="Z0 (start)" value={z0} unit="m" step={0.1} onChange={setZ0} />
      <NumInput label="ZE (end)" value={ze} unit="m" step={0.1} onChange={setZe} />
      <NumInput label="ARPH" value={arph} unit="m" step={0.1} onChange={setArph} />
      <hr className="border-neutral-800" />
      <NumInput label="Width App" value={p.approachWidthM} unit="m" onChange={(v) => set('approachWidthM', v)} />
      <NumInput label="Slope" value={p.transitionSlopePct} unit="%" step={0.1} onChange={(v) => set('transitionSlopePct', v)} />
      <CalculateButton type="transitional" disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
