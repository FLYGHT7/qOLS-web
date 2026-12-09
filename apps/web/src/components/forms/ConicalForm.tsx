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

export default function ConicalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const setResults = useSurfaceStore((s) => s.setResults)
  const setCalculating = useSurfaceStore((s) => s.setCalculating)
  const [radiusM, setRadiusM] = useState(rules.conical.default_radius_m)
  const [heightM, setHeightM] = useState(rules.conical.height_m[cls][code])

  async function calculate() {
    if (!hasRunway) return
    setCalculating(true)
    try {
      const features = await postCalculate('conical', { runway, radiusM, heightM })
      setResults('conical', features)
    } catch (err) {
      console.error('Conical calculation failed:', err)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="space-y-2">
      <NumInput label="Radius (m)" value={radiusM} unit="m" onChange={setRadiusM} />
      <NumInput label="Height (m)" value={heightM} unit="m" onChange={setHeightM} />
      <p className="text-[10px] text-neutral-500">Slope: {rules.conical.slope_pct}%</p>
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
