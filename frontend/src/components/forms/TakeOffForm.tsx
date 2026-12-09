import { useState } from 'react'
import NumInput from '@/components/NumInput'
import type { RunwayInput } from '@/geometry/types'
import type { AerodromeCode } from '@/types/api'
import { useSurfaceStore } from '@/store/surfaceStore'
import { postCalculate } from '@/api/calculate'

const DEFAULTS: Record<AerodromeCode, {
  initialWidthM: number; maxWidthM: number; slopePct: number
  divergencePct: number; surfaceLengthM: number; startDistanceM: number
}> = {
  '1': { initialWidthM: 60,  maxWidthM: 380,  slopePct: 5, divergencePct: 10,   surfaceLengthM: 1600,  startDistanceM: 30 },
  '2': { initialWidthM: 80,  maxWidthM: 580,  slopePct: 4, divergencePct: 10,   surfaceLengthM: 2500,  startDistanceM: 60 },
  '3': { initialWidthM: 180, maxWidthM: 1800, slopePct: 2, divergencePct: 12.5, surfaceLengthM: 15000, startDistanceM: 60 },
  '4': { initialWidthM: 180, maxWidthM: 1800, slopePct: 2, divergencePct: 12.5, surfaceLengthM: 15000, startDistanceM: 60 },
}

interface Props {
  runway: RunwayInput
  hasRunway: boolean
  code: AerodromeCode
}

export default function TakeOffForm({ runway, hasRunway, code }: Props) {
  const setResults = useSurfaceStore((s) => s.setResults)
  const setCalculating = useSurfaceStore((s) => s.setCalculating)
  const d = DEFAULTS[code]

  const [z0, setZ0] = useState(runway.threshold.z)
  const [p, setP] = useState({ ...d, clearwayLengthM: 0 })

  const set = <K extends keyof typeof p>(k: K, v: number) => setP((prev) => ({ ...prev, [k]: v }))

  async function calculate() {
    if (!hasRunway) return
    setCalculating(true)
    try {
      const rwy = {
        ...runway,
        threshold: { ...runway.threshold, z: z0 },
        runwayEndElevation: z0,  // ZE = Z0 per ICAO convention for take-off
      }
      const features = await postCalculate('takeOff', { runway: rwy, ...p })
      setResults('takeOff', features)
    } catch (err) {
      console.error('Take-Off calculation failed:', err)
    } finally {
      setCalculating(false)
    }
  }

  return (
    <div className="space-y-2">
      <NumInput label="DER Elevation (m)" value={z0} unit="m" step={0.1} onChange={setZ0} />
      <hr className="border-neutral-700" />
      <NumInput label="Width Dep (m)" value={p.initialWidthM} unit="m" onChange={(v) => set('initialWidthM', v)} />
      <NumInput label="Max Width (m)" value={p.maxWidthM} unit="m" onChange={(v) => set('maxWidthM', v)} />
      <NumInput label="Divergence (%)" value={p.divergencePct} unit="%" step={0.1} onChange={(v) => set('divergencePct', v)} />
      <NumInput label="Slope (%)" value={p.slopePct} unit="%" step={0.1} onChange={(v) => set('slopePct', v)} />
      <NumInput label="Surface Length (m)" value={p.surfaceLengthM} unit="m" onChange={(v) => set('surfaceLengthM', v)} />
      <hr className="border-neutral-700" />
      <NumInput label="Start Dist (m)" value={p.startDistanceM} unit="m" onChange={(v) => set('startDistanceM', v)} />
      <NumInput label="CWY Length (m)" value={p.clearwayLengthM} unit="m" onChange={(v) => set('clearwayLengthM', v)} />
      <p className="text-[10px] text-neutral-500">Effective start = max(Start Dist, CWY Length)</p>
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
