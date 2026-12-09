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

export default function ApproachForm({ runway, hasRunway, rules, cls, code }: Props) {
  const setResults = useSurfaceStore((s) => s.setResults)
  const setCalculating = useSurfaceStore((s) => s.setCalculating)
  const a = rules.approach

  const [z0, setZ0] = useState(runway.threshold.z)
  const [ze, setZe] = useState(runway.runwayEndElevation)
  const [arph, setArph] = useState(runway.arpElevation)

  const [p, setP] = useState({
    approachWidthM:           a.width_m[cls][code],
    thresholdOffsetM:         a.threshold_offset_m[cls][code],  // from ICAO rules, not shown
    divergencePct:            a.divergence_pct[cls][code],       // from ICAO rules, not shown
    firstSectionLengthM:      a.L1_m[cls][code],
    firstSectionSlopePct:     a.slope1_pct[cls][code],           // from ICAO rules, not shown
    secondSectionLengthM:     a.L2_m[cls][code],
    secondSectionSlopePct:    a.slope2_pct[cls][code],           // from ICAO rules, not shown
    horizontalSectionLengthM: a.LH_m[cls][code],
  })

  const set = <K extends keyof typeof p>(k: K, v: number) => setP((prev) => ({ ...prev, [k]: v }))

  async function calculate() {
    if (!hasRunway) return
    setCalculating(true)
    try {
      const rwy = {
        ...runway,
        threshold: { ...runway.threshold, z: z0 },
        runwayEndElevation: ze,
        arpElevation: arph,
      }
      const features = await postCalculate('approach', { runway: rwy, ...p })
      setResults('approach', features)
    } catch (err) {
      console.error('Approach calculation failed:', err)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="space-y-2">
      <NumInput label="Width App (m)" value={p.approachWidthM} unit="m" onChange={(v) => set('approachWidthM', v)} />
      <NumInput label="Z0 (m)" value={z0} unit="m" step={0.1} onChange={setZ0} />
      <NumInput label="ZE (m)" value={ze} unit="m" step={0.1} onChange={setZe} />
      <NumInput label="ARPH (m)" value={arph} unit="m" step={0.1} onChange={setArph} />
      <hr className="border-neutral-700" />
      <NumInput label="L1 (m)" value={p.firstSectionLengthM} unit="m" onChange={(v) => set('firstSectionLengthM', v)} />
      <NumInput label="L2 (m)" value={p.secondSectionLengthM} unit="m" onChange={(v) => set('secondSectionLengthM', v)} />
      <NumInput label="LH (m)" value={p.horizontalSectionLengthM} unit="m" onChange={(v) => set('horizontalSectionLengthM', v)} />
      <button
        onClick={calculate}
        disabled={!hasRunway}
        className={`w-full mt-1 text-xs font-medium py-2 rounded-sm transition-colors ${
          hasRunway
            ? 'bg-blue-600 hover:bg-blue-500 text-white'
            : 'bg-neutral-700 text-neutral-500 cursor-not-allowed'
        }`}
      >
        Calculate
      </button>
    </div>
  )
}
