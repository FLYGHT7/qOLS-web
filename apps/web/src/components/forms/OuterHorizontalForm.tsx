import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@ols/geometry'
import { useSurfaceStore } from '@/store/surfaceStore'
import CalculateButton from '@/components/CalculateButton'

interface Props {
  runway: RunwayInput
  hasRunway: boolean
}

export default function OuterHorizontalForm({ runway, hasRunway }: Props) {
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const arpX = (runway.centerlineStart.x + runway.centerlineEnd.x) / 2
  const arpY = (runway.centerlineStart.y + runway.centerlineEnd.y) / 2
  const [arph, setArph] = useState(runway.arpElevation)
  const [radiusM, setRadiusM] = useState(15000)
  const [heightM, setHeightM] = useState(150 + arph)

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
      <NumInput label="ARPH" value={arph} unit="m" step={0.1} onChange={(v) => { setArph(v); setHeightM(150 + v) }} />
      <NumInput label="Radius" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height" value={heightM} unit="m" step={0.1} onChange={setHeightM} />
      <p className="hint">ICAO: 150 m above ARP</p>
      <CalculateButton type="outerHorizontal" disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
