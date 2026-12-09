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

export default function InnerHConicalForm({ runway, hasRunway, rules, cls, code }: Props) {
  const setResults = useSurfaceStore((s) => s.setResults)
  const setCalculating = useSurfaceStore((s) => s.setCalculating)
  const [arph, setArph] = useState(runway.arpElevation)
  const ihBase = rules.inner_horizontal.height_m  // 45 m
  const [ihRadiusM, setIhRadiusM] = useState(rules.inner_horizontal.radius_m[cls][code])
  const [ihHeightM, setIhHeightM] = useState(ihBase + arph)
  const [conicRadiusM, setConicRadiusM] = useState(rules.conical.default_radius_m)
  const [conicHeightM, setConicHeightM] = useState(rules.conical.height_m[cls][code])

  async function calculate() {
    if (!hasRunway) return
    setCalculating(true)
    try {
      const features = await postCalculate('innerHorizontalConical', {
        runway,
        ihRadiusM,
        ihHeightM,
        conicRadiusM,
        conicHeightM,
      })
      setResults('innerHorizontalConical', features)
    } catch (err) {
      console.error('IH+Conical calculation failed:', err)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="space-y-2">
      <NumInput label="ARPH (m)" value={arph} unit="m" step={0.1} onChange={(v) => { setArph(v); setIhHeightM(ihBase + v) }} />
      <hr className="border-neutral-700" />
      <p className="text-[10px] text-neutral-500 uppercase">Inner Horizontal</p>
      <NumInput label="Radius (m)" value={ihRadiusM} unit="m" onChange={setIhRadiusM} />
      <NumInput label="Height (m)" value={ihHeightM} unit="m" step={0.1} onChange={setIhHeightM} />
      <hr className="border-neutral-700" />
      <p className="text-[10px] text-neutral-500 uppercase">Conical</p>
      <NumInput label="Radius (m)" value={conicRadiusM} unit="m" onChange={setConicRadiusM} />
      <NumInput label="Height (m)" value={conicHeightM} unit="m" onChange={setConicHeightM} />
      <p className="text-[10px] text-neutral-500">Slope: {rules.conical.slope_pct}%</p>
      <button
        onClick={calculate}
        disabled={!hasRunway}
        className={`w-full mt-1 text-xs font-medium py-2 rounded-sm transition-colors ${
          hasRunway ? 'bg-blue-600 hover:bg-blue-500 text-white' : 'bg-neutral-700 text-neutral-500 cursor-not-allowed'
        }`}
      >
        Calculate Both
      </button>
    </div>
  )
}
