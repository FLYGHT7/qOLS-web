import { thresholdSide, type RunwayInput } from '@ols/geometry'
import NumInput from '@/components/NumInput'
import { ELEVATION_LABELS, elevationOf, type ElevationKey } from '@/lib/elevations'
import { terrainElevations } from '@/map/terrainCheck'
import { useLayerStore } from '@/store/layerStore'

interface Props {
  runway: RunwayInput
  hasRunway: boolean
  show: ElevationKey[]
  /** Replaces the label, e.g. "DER Elevation". */
  label?: string
}

export default function ElevationFields({ runway, hasRunway, show, label }: Props) {
  const setElevations = useLayerStore((s) => s.setElevations)
  const samples = useLayerStore((s) => s.terrainSamples)
  const geoidN = useLayerStore((s) => s.geoidN)
  const geoidReady = useLayerStore((s) => s.geoidReady)
  const terrain = hasRunway && samples && geoidReady ? terrainElevations(samples, geoidN, thresholdSide(runway)) : null
  const measured = !!terrain && show.every((k) => elevationOf(runway, k) === terrain[k])
  const source = useLayerStore((s) => s.runwaySource)
  const published = hasRunway && !!source && show.every((k) => elevationOf(runway, k) === source.elevations[k])

  return (
    <>
      {show.map((key) => (
        <NumInput
          key={key}
          label={label ?? ELEVATION_LABELS[key]}
          value={elevationOf(runway, key)}
          unit="m"
          step={0.1}
          disabled={!hasRunway}
          clearable
          onChange={(v) => setElevations({ [key]: v })}
        />
      ))}
      {published && <p className="text-xs text-amber-300">From OurAirports, not official. Check against the AIP.</p>}
      {measured && !published && (
        <p className="text-xs text-amber-300">Measured from the map terrain (±20 m). Type the official values for real studies.</p>
      )}
      {terrain && !measured && (
        <div className="flex items-center justify-between gap-2">
          <p className="hint tabular-nums">
            Map terrain: {show.map((k) => `${label ?? ELEVATION_LABELS[k]} ${terrain[k]}`).join(', ')} m
          </p>
          <button
            type="button"
            className="btn shrink-0"
            onClick={() => setElevations(Object.fromEntries(show.map((k) => [k, terrain[k]])))}
          >
            Use terrain
          </button>
        </div>
      )}
    </>
  )
}
