import { useState } from 'react'
import NumInput from '@/components/NumInput'
import { takeOffRunway, type RunwayInput } from '@ols/geometry'
import type { AerodromeCode } from '@/types/api'
import { useSurfaceStore } from '@/store/surfaceStore'
import CalculateButton from '@/components/CalculateButton'
import ElevationFields from '@/components/ElevationFields'
import { missingElevations } from '@/lib/elevations'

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
  const runCalculation = useSurfaceStore((s) => s.calculate)
  const d = DEFAULTS[code]

  // The surface starts at the departure end of the chosen direction, at that end's elevation.
  const derKey = runway.direction === 0 ? 'end' : 'start'
  const [p, setP] = useState({ ...d, clearwayLengthM: 0 })

  const set = <K extends keyof typeof p>(k: K, v: number) => setP((prev) => ({ ...prev, [k]: v }))

  function calculate() {
    if (!hasRunway) return
    void runCalculation('takeOff', { runway: takeOffRunway(runway, runway.direction), ...p })
  }

  return (
    <div className="space-y-2">
      <ElevationFields runway={runway} hasRunway={hasRunway} show={[derKey]} label="DER Elevation" />
      <p className="hint">Climbs past the {runway.direction === 0 ? 'end' : 'start'} of the centerline.</p>
      <hr className="border-neutral-800" />
      <NumInput label="Width Dep" value={p.initialWidthM} unit="m" onChange={(v) => set('initialWidthM', v)} />
      <NumInput label="Max Width" value={p.maxWidthM} unit="m" onChange={(v) => set('maxWidthM', v)} />
      <NumInput label="Divergence" value={p.divergencePct} unit="%" step={0.1} onChange={(v) => set('divergencePct', v)} />
      <NumInput label="Slope" value={p.slopePct} unit="%" step={0.1} onChange={(v) => set('slopePct', v)} />
      <NumInput label="Surface Length" value={p.surfaceLengthM} unit="m" onChange={(v) => set('surfaceLengthM', v)} />
      <hr className="border-neutral-800" />
      <NumInput label="Start Dist" value={p.startDistanceM} unit="m" onChange={(v) => set('startDistanceM', v)} />
      <NumInput label="CWY Length" value={p.clearwayLengthM} unit="m" onChange={(v) => set('clearwayLengthM', v)} />
      <p className="hint">Effective start = max(Start Dist, CWY Length)</p>
      <CalculateButton type="takeOff" missing={missingElevations(runway, [derKey])} disabled={!hasRunway} onClick={calculate} />
    </div>
  )
}
