import { useState } from 'react'
import NumInput from '@/components/NumInput'
import { conicalAboveInnerHorizontal, type RunwayInput } from '@ols/geometry'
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

export default function ConicalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const [arph, setArph] = useState(runway.arpElevation)
  const [heightM, setHeightM] = useState(rules.conical.height_m[cls][code])
  const [typedRadius, setRadiusM] = useState<number | null>(null)
  const derived = conicalAboveInnerHorizontal({
    arpElevation: arph,
    innerRadiusM: rules.inner_horizontal.radius_m[cls][code],
    heightM,
    slopePct: rules.conical.slope_pct,
  })
  const radiusM = typedRadius ?? derived.radiusM

  function calculate() {
    if (!hasRunway) return
    void runCalculation('conical', { runway, radiusM, heightM: derived.topElevationM })
  }

  return (
    <div className="space-y-2">
      <NumInput label="ARPH" value={arph} unit="m" step={0.1} onChange={setArph} />
      <NumInput label="Radius" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height" value={heightM} unit="m" onChange={setHeightM} />
      <p className="hint">
        Slope {rules.conical.slope_pct}%. Height above the inner horizontal; outer edge at {derived.topElevationM.toFixed(1)} m AMSL.
      </p>
      <CalculateButton type="conical" disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
