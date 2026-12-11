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

export default function InnerHConicalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const arph = runway.arpElevation
  const ihBase = rules.inner_horizontal.height_m  // 45 m
  const [ihRadiusM, setIhRadiusM] = useState(rules.inner_horizontal.radius_m[cls][code])
  // 45 m above the ARP unless typed; a new ARP elevation brings the default back.
  const [typedHeight, setTypedHeight] = useState<{ arph: number; value: number } | null>(null)
  const ihHeightM = typedHeight && Object.is(typedHeight.arph, arph) ? typedHeight.value : ihBase + arph
  const setIhHeightM = (value: number) => setTypedHeight({ arph, value })
  const [conicHeightM, setConicHeightM] = useState(rules.conical.height_m[cls][code])
  const [typedConicRadius, setConicRadiusM] = useState<number | null>(null)
  const conicRadiusM = typedConicRadius ?? conicalAboveInnerHorizontal({
    arpElevation: arph,
    innerRadiusM: ihRadiusM,
    heightM: conicHeightM,
    slopePct: rules.conical.slope_pct,
  }).radiusM
  // The conical rises from the inner horizontal, wherever its height was set.
  const conicTopM = ihHeightM + conicHeightM

  function calculate() {
    if (!hasRunway) return
    void runCalculation('innerHorizontalConical', {
      runway,
      ihRadiusM,
      ihHeightM,
      conicRadiusM,
      conicHeightM: conicTopM,
      slopePct: rules.conical.slope_pct, // for the terrain comparison
    })
  }

  return (
    <div className="space-y-2">
      <ElevationFields runway={runway} hasRunway={hasRunway} show={['arp']} />
      <hr className="border-neutral-800" />
      <p className="pt-1 text-xs font-semibold text-neutral-200">Inner Horizontal</p>
      <NumInput label="Radius" value={ihRadiusM} unit="m" onChange={setIhRadiusM} />
      <NumInput label="Height" value={ihHeightM} clearable unit="m" step={0.1} onChange={setIhHeightM} />
      <hr className="border-neutral-800" />
      <p className="pt-1 text-xs font-semibold text-neutral-200">Conical</p>
      <NumInput label="Radius" value={conicRadiusM} unit="m" onChange={setConicRadiusM} />
      <NumInput label="Height" value={conicHeightM} unit="m" onChange={setConicHeightM} />
      <p className="hint">
        Slope {rules.conical.slope_pct}%. Height above the inner horizontal
        {Number.isFinite(conicTopM) && `; outer edge at ${conicTopM.toFixed(1)} m AMSL`}.
      </p>
      <CalculateButton type="innerHorizontalConical" missing={missingElevations(runway, ['arp'])} disabled={!hasRunway} onClick={calculate} label="Calculate both" />
    </div>
  )
}
