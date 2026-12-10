import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@ols/geometry'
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

export default function InnerHorizontalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const [radiusM, setRadiusM] = useState(rules.inner_horizontal.radius_m[cls][code])
  const [arph, setArph] = useState(runway.arpElevation)
  const heightBase = rules.inner_horizontal.height_m  // 45 m above ARP
  const [heightM, setHeightM] = useState(heightBase + arph)

  function calculate() {
    if (!hasRunway) return
    void runCalculation('innerHorizontal', { runway, radiusM, heightM })
  }

  return (
    <div className="space-y-2">
      <NumInput label="ARPH" value={arph} unit="m" step={0.1} onChange={(v) => { setArph(v); setHeightM(heightBase + v) }} />
      <NumInput label="Radius" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height" value={heightM} unit="m" step={0.1} onChange={setHeightM} />
      <p className="hint">ICAO: {heightBase} m above ARP</p>
      <CalculateButton type="innerHorizontal" disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
