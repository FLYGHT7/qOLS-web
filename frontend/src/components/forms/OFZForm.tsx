import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@/geometry/types'
import type { IcaoRuleSet, RunwayClassification, AerodromeCode } from '@/types/api'
import { useSurfaceStore } from '@/store/surfaceStore'
import { postCalculate } from '@/api/calculate'

type PrecisionClass = 'Precision Approach CAT I' | 'Precision Approach CAT II or III'

interface Props {
  runway: RunwayInput
  hasRunway: boolean
  rules: IcaoRuleSet
  cls: RunwayClassification
  code: AerodromeCode
}

function isPrecision(cls: RunwayClassification): cls is PrecisionClass {
  return cls === 'Precision Approach CAT I' || cls === 'Precision Approach CAT II or III'
}

function defaults(rules: IcaoRuleSet, cls: PrecisionClass, code: AerodromeCode) {
  const o = rules.ofz
  const ia = rules.inner_approach
  const bl = rules.balked_landing
  return {
    widthM: o.width_m[cls]?.[code] ?? 120,
    ihSlopePct: o.ih_slope_pct[cls]?.[code] ?? 33.3,
    innerApproachWidthM: ia.width_m[cls]?.[code] ?? 120,
    innerApproachDistFromThrM: ia.distance_from_threshold_m[cls]?.[code] ?? 60,
    innerApproachLengthM: ia.length_m[cls]?.[code] ?? 900,
    innerApproachSlopePct: ia.slope_pct[cls]?.[code] ?? 2,
    balkedWidthM: bl.width_m[cls]?.[code] ?? 120,
    balkedDistFromThrM: bl.distance_from_threshold_m[cls]?.[code] ?? 1800,
    balkedDivergencePct: bl.divergence_pct[cls]?.[code] ?? 10,
    balkedSlopePct: bl.slope_pct[cls]?.[code] ?? 3.33,
  }
}

export default function OFZForm({ runway, hasRunway, rules, cls, code }: Props) {
  const setResults = useSurfaceStore((s) => s.setResults)
  const setCalculating = useSurfaceStore((s) => s.setCalculating)
  const precision = isPrecision(cls)
  const safeCls: PrecisionClass = precision ? cls : 'Precision Approach CAT I'

  const [z0, setZ0] = useState(runway.threshold.z)
  const [ze, setZe] = useState(runway.runwayEndElevation)
  const [arph, setArph] = useState(runway.arpElevation)
  const [p, setP] = useState(() => defaults(rules, safeCls, code))
  const set = <K extends keyof typeof p>(k: K, v: number) => setP((prev) => ({ ...prev, [k]: v }))

  if (!precision) {
    return (
      <p className="text-xs text-neutral-500 text-center py-4">
        OFZ applies only to Precision Approach CAT I and CAT II/III.
      </p>
    )
  }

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
      const features = await postCalculate('ofz', { runway: rwy, ...p })
      setResults('ofz', features)
    } catch (err) {
      console.error('OFZ calculation failed:', err)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="space-y-2">
      <NumInput label="Z0 (m)" value={z0} unit="m" step={0.1} onChange={setZ0} />
      <NumInput label="ZE (m)" value={ze} unit="m" step={0.1} onChange={setZe} />
      <NumInput label="ARPH (m)" value={arph} unit="m" step={0.1} onChange={setArph} />
      <hr className="border-neutral-700" />
      <NumInput label="Width (m)" value={p.widthM} unit="m" onChange={(v) => set('widthM', v)} />
      <NumInput label="IT Slope (%)" value={p.ihSlopePct} unit="%" step={0.1} onChange={(v) => set('ihSlopePct', v)} />
      <hr className="border-neutral-700" />
      <p className="text-[10px] text-neutral-500 uppercase tracking-wider">Inner Approach</p>
      <NumInput label="Width (m)" value={p.innerApproachWidthM} unit="m" onChange={(v) => set('innerApproachWidthM', v)} />
      <NumInput label="Dist THR (m)" value={p.innerApproachDistFromThrM} unit="m" onChange={(v) => set('innerApproachDistFromThrM', v)} />
      <NumInput label="Length (m)" value={p.innerApproachLengthM} unit="m" onChange={(v) => set('innerApproachLengthM', v)} />
      <NumInput label="Slope (%)" value={p.innerApproachSlopePct} unit="%" step={0.01} onChange={(v) => set('innerApproachSlopePct', v)} />
      <hr className="border-neutral-700" />
      <p className="text-[10px] text-neutral-500 uppercase tracking-wider">Balked Landing</p>
      <NumInput label="Width (m)" value={p.balkedWidthM} unit="m" onChange={(v) => set('balkedWidthM', v)} />
      <NumInput label="Dist THR (m)" value={p.balkedDistFromThrM} unit="m" onChange={(v) => set('balkedDistFromThrM', v)} />
      <NumInput label="Divergence (%)" value={p.balkedDivergencePct} unit="%" step={0.1} onChange={(v) => set('balkedDivergencePct', v)} />
      <NumInput label="Slope (%)" value={p.balkedSlopePct} unit="%" step={0.01} onChange={(v) => set('balkedSlopePct', v)} />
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
