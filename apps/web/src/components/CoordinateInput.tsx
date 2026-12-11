import { useState } from 'react'
import type { RunwayInput } from '@ols/geometry'
import { dist2d } from '@ols/geometry'
import { parseAngle } from '@/lib/dms'
import { wgs84ToUTM } from '@/map/projection'
import { useLayerStore } from '@/store/layerStore'

const EMPTY = { lat: '', lon: '', elev: '' }
type End = typeof EMPTY

/** Runway from its two thresholds, as published: THR 1 = start of the centerline, THR 2 = end. */
export default function CoordinateInput({ onDetectDirection }: { onDetectDirection: (d: 0 | -1) => void }) {
  const setRunwayInput = useLayerStore((s) => s.setRunwayInput)
  const setSR = useLayerStore((s) => s.setSpatialReferenceWkid)
  const [ends, setEnds] = useState<[End, End]>([EMPTY, EMPTY])
  const [error, setError] = useState<string | null>(null)

  const set = (i: 0 | 1, key: keyof End, value: string) => {
    setError(null)
    setEnds((prev) => prev.map((e, j) => (j === i ? { ...e, [key]: value } : e)) as [End, End])
  }

  function submit(event: React.FormEvent) {
    event.preventDefault()
    const read = (e: End, name: string) => {
      const lat = parseAngle(e.lat, 'lat')
      const lon = parseAngle(e.lon, 'lon')
      if (lat === null) throw new Error(`${name} latitude is not valid. Example: 14°03'10.4"N`)
      if (lon === null) throw new Error(`${name} longitude is not valid. Example: 087°13'12"W`)
      const elev = e.elev.trim() === '' ? NaN : Number(e.elev.replace(',', '.'))
      if (e.elev.trim() !== '' && !Number.isFinite(elev)) throw new Error(`${name} elevation is not a number.`)
      return { lat, lon, elev }
    }
    try {
      const one = read(ends[0], 'THR 1')
      const two = read(ends[1], 'THR 2')
      // Both ends in the UTM zone of THR 1, even across a zone boundary.
      const p1 = wgs84ToUTM(one.lon, one.lat)
      const p2 = wgs84ToUTM(two.lon, two.lat, p1.wkid)
      const length = dist2d({ ...p1, z: 0 }, { ...p2, z: 0 })
      if (length < 100 || length > 10_000) {
        throw new Error(`THR 1 and THR 2 are ${Math.round(length)} m apart. Check the coordinates.`)
      }
      const input: RunwayInput = {
        centerlineStart: { x: p1.x, y: p1.y, z: 0 },
        centerlineEnd: { x: p2.x, y: p2.y, z: 0 },
        threshold: { x: p1.x, y: p1.y, z: one.elev },
        runwayEndElevation: two.elev,
        arpElevation: NaN,
        direction: 0,
      }
      setSR(p1.wkid)
      onDetectDirection(0)
      setRunwayInput(input)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  const field = (i: 0 | 1, key: keyof End, label: string, placeholder: string) => (
    <label className="grid grid-cols-[4.5rem_1fr] items-center gap-2 text-xs text-neutral-300">
      {label}
      <input
        value={ends[i][key]}
        onChange={(e) => set(i, key, e.target.value)}
        placeholder={placeholder}
        aria-label={`THR ${i + 1} ${label}`}
        className="field w-full tabular-nums"
      />
    </label>
  )

  return (
    <form onSubmit={submit} className="space-y-3">
      {([0, 1] as const).map((i) => (
        <fieldset key={i} className="space-y-1.5">
          <legend className="mb-1 text-xs font-semibold text-neutral-200">THR {i + 1}</legend>
          {field(i, 'lat', 'Latitude', `14°03'10.4"N`)}
          {field(i, 'lon', 'Longitude', `087°13'12"W`)}
          {field(i, 'elev', 'Elevation', 'm, optional')}
        </fieldset>
      ))}
      <p className="hint">Degrees-minutes-seconds or decimal. An empty elevation is measured from the map.</p>
      <button type="submit" className="btn btn-primary w-full">Set runway</button>
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
    </form>
  )
}
