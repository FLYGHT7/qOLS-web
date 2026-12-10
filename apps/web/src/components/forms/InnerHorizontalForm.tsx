import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@ols/geometry'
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

export default function InnerHorizontalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const [radiusM, setRadiusM] = useState(rules.inner_horizontal.radius_m[cls][code])
  const arph = runway.arpElevation
  const heightBase = rules.inner_horizontal.height_m  // 45 m above ARP
  // 45 m above the ARP unless typed; a new ARP elevation brings the default back.
  const [typedHeight, setTypedHeight] = useState<{ arph: number; value: number } | null>(null)
  const heightM = typedHeight && Object.is(typedHeight.arph, arph) ? typedHeight.value : heightBase + arph
  const setHeightM = (value: number) => setTypedHeight({ arph, value })

  function calculate() {
    if (!hasRunway) return
    void runCalculation('innerHorizontal', { runway, radiusM, heightM })
  }

  return (
    <div className="space-y-2">
      <ElevationFields runway={runway} hasRunway={hasRunway} show={['arp']} />
      <NumInput label="Radius" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height" value={heightM} clearable unit="m" step={0.1} onChange={setHeightM} />
      <p className="hint">ICAO: {heightBase} m above ARP</p>
      <CalculateButton type="innerHorizontal" missing={missingElevations(runway, ['arp'])} disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
