import { useState } from 'react'
import NumInput from '@/components/NumInput'
import { conicalAboveInnerHorizontal, type RunwayInput } from '@ols/geometry'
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

export default function ConicalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const arph = runway.arpElevation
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
    void runCalculation('conical', {
      runway, radiusM, heightM: derived.topElevationM,
      // Not used by the calculation: the terrain comparison needs the slope of the conical.
      innerRadiusM: rules.inner_horizontal.radius_m[cls][code], slopePct: rules.conical.slope_pct,
    })
  }

  return (
    <div className="space-y-2">
      <ElevationFields runway={runway} hasRunway={hasRunway} show={['arp']} />
      <NumInput label="Radius" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height" value={heightM} unit="m" onChange={setHeightM} />
      <p className="hint">
        Slope {rules.conical.slope_pct}%. Height above the inner horizontal
        {Number.isFinite(arph) && `; outer edge at ${derived.topElevationM.toFixed(1)} m AMSL`}.
      </p>
      <CalculateButton type="conical" missing={missingElevations(runway, ['arp'])} disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
