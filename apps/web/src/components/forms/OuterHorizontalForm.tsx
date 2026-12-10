import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@ols/geometry'
import { useSurfaceStore } from '@/store/surfaceStore'
import CalculateButton from '@/components/CalculateButton'
import ElevationFields from '@/components/ElevationFields'
import { missingElevations } from '@/lib/elevations'

interface Props {
  runway: RunwayInput
  hasRunway: boolean
}

export default function OuterHorizontalForm({ runway, hasRunway }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const arpX = (runway.centerlineStart.x + runway.centerlineEnd.x) / 2
  const arpY = (runway.centerlineStart.y + runway.centerlineEnd.y) / 2
  const arph = runway.arpElevation
  const [radiusM, setRadiusM] = useState(15000)
  // 150 m above the ARP unless typed; a new ARP elevation brings the default back.
  const [typedHeight, setTypedHeight] = useState<{ arph: number; value: number } | null>(null)
  const heightM = typedHeight && Object.is(typedHeight.arph, arph) ? typedHeight.value : 150 + arph
  const setHeightM = (value: number) => setTypedHeight({ arph, value })

  function calculate() {
    if (!hasRunway) return
    void runCalculation('outerHorizontal', {
      arpPoint: { x: arpX, y: arpY, z: arph },
      radiusM,
      heightM,
    })
  }

  return (
    <div className="space-y-2">
      <ElevationFields runway={runway} hasRunway={hasRunway} show={['arp']} />
      <NumInput label="Radius" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height" value={heightM} clearable unit="m" step={0.1} onChange={setHeightM} />
      <p className="hint">ICAO: 150 m above ARP</p>
      <CalculateButton type="outerHorizontal" missing={missingElevations(runway, ['arp'])} disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
