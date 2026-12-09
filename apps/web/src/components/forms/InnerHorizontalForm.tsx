import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@/geometry/types'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import { useSurfaceStore } from '@/store/surfaceStore'
import { postCalculate } from '@/api/calculate'

interface Props {
  runway: RunwayInput
  hasRunway: boolean
  rules: IcaoRuleSet
  cls: RunwayClassification
  code: AerodromeCode
}

export default function InnerHorizontalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const setResults = useSurfaceStore((s) => s.setResults)
  const setCalculating = useSurfaceStore((s) => s.setCalculating)
  const [radiusM, setRadiusM] = useState(rules.inner_horizontal.radius_m[cls][code])
  const [arph, setArph] = useState(runway.arpElevation)
  const heightBase = rules.inner_horizontal.height_m  // 45 m above ARP
  const [heightM, setHeightM] = useState(heightBase + arph)

  async function calculate() {
    if (!hasRunway) return
    setCalculating(true)
    try {
      const features = await postCalculate('innerHorizontal', { runway, radiusM, heightM })
      setResults('innerHorizontal', features)
    } catch (err) {
      console.error('Inner Horizontal calculation failed:', err)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="space-y-2">
      <NumInput label="ARPH (m)" value={arph} unit="m" step={0.1} onChange={(v) => { setArph(v); setHeightM(heightBase + v) }} />
      <NumInput label="Radius (m)" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height (m)" value={heightM} unit="m" step={0.1} onChange={setHeightM} />
      <p className="text-[10px] text-neutral-500">ICAO: {heightBase} m above ARP</p>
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
