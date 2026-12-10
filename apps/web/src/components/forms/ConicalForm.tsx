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

export default function ConicalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const [radiusM, setRadiusM] = useState(rules.conical.default_radius_m)
  const [heightM, setHeightM] = useState(rules.conical.height_m[cls][code])

  function calculate() {
    if (!hasRunway) return
    void runCalculation('conical', { runway, radiusM, heightM })
  }

  return (
    <div className="space-y-2">
      <NumInput label="Radius" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height" value={heightM} unit="m" onChange={setHeightM} />
      <p className="hint">Slope: {rules.conical.slope_pct}%</p>
      <CalculateButton type="conical" disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
