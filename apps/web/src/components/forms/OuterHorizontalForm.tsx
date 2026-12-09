import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@/geometry/types'
import { useSurfaceStore } from '@/store/surfaceStore'
import { postCalculate } from '@/api/calculate'

interface Props {
  runway: RunwayInput
  hasRunway: boolean
}

export default function OuterHorizontalForm({ runway, hasRunway }: Props) {
  const setResults = useSurfaceStore((s) => s.setResults)
  const setCalculating = useSurfaceStore((s) => s.setCalculating)
  const arpX = (runway.centerlineStart.x + runway.centerlineEnd.x) / 2
  const arpY = (runway.centerlineStart.y + runway.centerlineEnd.y) / 2
  const [arph, setArph] = useState(runway.arpElevation)
  const [radiusM, setRadiusM] = useState(15000)
  const [heightM, setHeightM] = useState(150 + arph)

  async function calculate() {
    if (!hasRunway) return
    setCalculating(true)
    try {
      const features = await postCalculate('outerHorizontal', {
        arpPoint: { x: arpX, y: arpY, z: arph },
        radiusM,
        heightM,
      })
      setResults('outerHorizontal', features)
    } catch (err) {
      console.error('Outer Horizontal calculation failed:', err)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="space-y-2">
      <NumInput label="ARPH (m)" value={arph} unit="m" step={0.1} onChange={(v) => { setArph(v); setHeightM(150 + v) }} />
      <NumInput label="Radius (m)" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height (m)" value={heightM} unit="m" step={0.1} onChange={setHeightM} />
      <p className="text-[10px] text-neutral-500">ICAO: 150 m above ARP</p>
      <button
        onClick={calculate}
        disabled={!hasRunway}
        className={`w-full mt-1 text-xs font-medium py-2 rounded-sm transition-colors ${
          hasRunway ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-neutral-700 text-neutral-500 cursor-not-allowed'
        }`}
      >
        Calculate
      </button>
    </div>
  )
}
