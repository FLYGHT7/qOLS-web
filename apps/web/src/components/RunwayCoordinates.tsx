import { dist2d, thresholdSide, type Pt, type RunwayInput } from '@ols/geometry'

/** A threshold farther than this from its runway end is displaced: the two have different heights. */
const DISPLACED_M = 30

/** Confirmed runway points with the elevation used at each. */
export default function RunwayCoordinates({ runway, decimals = 0 }: { runway: RunwayInput; decimals?: number }) {
  const { centerlineStart: start, centerlineEnd: end, threshold } = runway
  const side = thresholdSide(runway)
  const displaced = dist2d(threshold, side === 0 ? start : end) > DISPLACED_M

  const row = (name: string, p: Pt, z: number | null) => (
    <>
      <dt>{name}</dt>
      <dd>
        {p.x.toFixed(decimals)}, {p.y.toFixed(decimals)}
        {z !== null && Number.isFinite(z) && ` · ${z.toFixed(1)} m`}
      </dd>
    </>
  )

  return (
    <dl className="hint grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 tabular-nums">
      {row('Start', start, side === 0 && displaced ? null : runway.threshold.z)}
      {row('End', end, side === -1 && displaced ? null : runway.runwayEndElevation)}
      {row('Threshold', threshold, side === 0 ? runway.threshold.z : runway.runwayEndElevation)}
    </dl>
  )
}
