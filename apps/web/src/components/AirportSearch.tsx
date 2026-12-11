import { useEffect, useState } from 'react'
import { thresholdSide } from '@ols/geometry'
import { fetchAirport, searchAirports, type AirportMatch } from '@/api/airports'
import { airportRunway, type Airport } from '@/lib/airportRunway'
import { useLayerStore } from '@/store/layerStore'

/** Runway from the airport database: find the airport, then pick the end you land on. */
export default function AirportSearch({ onDetectDirection }: { onDetectDirection: (d: 0 | -1) => void }) {
  const setRunwayInput = useLayerStore((s) => s.setRunwayInput)
  const setSR = useLayerStore((s) => s.setSpatialReferenceWkid)
  const setSource = useLayerStore((s) => s.setRunwaySource)
  const source = useLayerStore((s) => s.runwaySource)
  /** End the loaded threshold is on (0 = first designator). */
  const loadedEnd = useLayerStore((s) => (s.runwayInput ? (thresholdSide(s.runwayInput) === 0 ? 0 : 1) : null))
  const [query, setQuery] = useState('')
  const [found, setFound] = useState<{ query: string; matches: AirportMatch[] } | null>(null)
  const [airport, setAirport] = useState<Airport | null>(null)
  const [error, setError] = useState<string | null>(null)

  const typed = query.trim()
  const searching = typed.length >= 2 && !airport
  useEffect(() => {
    if (!searching) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      searchAirports(typed, abort.signal)
        .then((matches) => { setFound({ query: typed, matches }); setError(null) })
        .catch((err: unknown) => { if (!abort.signal.aborted) setError(String(err instanceof Error ? err.message : err)) })
    }, 250)
    return () => { clearTimeout(timer); abort.abort() }
  }, [typed, searching])

  function choose(icao: string) {
    fetchAirport(icao)
      .then((a) => { setAirport(a); setQuery(`${a.icao} ${a.name}`); setError(null) })
      .catch((err: unknown) => setError(String(err instanceof Error ? err.message : err)))
  }

  function use(runwayIndex: number, landing: 0 | 1) {
    const runway = airportRunway(airport!, runwayIndex, landing)
    setSR(runway.wkid)
    onDetectDirection(runway.input.direction)
    setRunwayInput(runway.input)
    setSource(runway.source)
  }

  const matches = searching && found?.query === typed ? found.matches : null

  return (
    <div className="space-y-2">
      <label className="block space-y-1 text-xs text-neutral-300">
        <span>Airport</span>
        <input
          type="search"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setAirport(null) }}
          onKeyDown={(e) => { if (e.key === 'Enter' && matches?.[0]) choose(matches[0].icao) }}
          placeholder="ICAO, IATA or name"
          className="field w-full"
        />
      </label>

      {matches && (
        <ul aria-label="Airports found" className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/12 bg-black/25">
          {matches.map((m) => (
            <li key={m.icao}>
              <button
                type="button"
                onClick={() => choose(m.icao)}
                className="flex w-full items-baseline gap-2 px-3 py-2 text-left text-xs hover:bg-white/10"
              >
                <span className="font-semibold tabular-nums text-neutral-100">{m.icao}</span>
                <span className="min-w-0 flex-1 truncate text-neutral-300">{m.name}</span>
                <span className="text-neutral-400">{m.country}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="hint px-2 py-1.5">No airport found. Use Coords instead.</li>}
        </ul>
      )}

      {airport?.runways.map(({ ends }, i) => (
        <fieldset key={ends[0].ident + ends[1].ident}>
          <legend className="mb-1 text-xs text-neutral-300">Runway {ends[0].ident}/{ends[1].ident}: land on</legend>
          <div className="segmented grid grid-cols-2">
            {([0, 1] as const).map((landing) => (
              <button
                type="button"
                key={landing}
                className="btn"
                aria-pressed={source?.icao === airport.icao && source.idents[0] === ends[0].ident && loadedEnd === landing}
                onClick={() => use(i, landing)}
              >
                {ends[landing].ident}
              </button>
            ))}
          </div>
        </fieldset>
      ))}

      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      {source && loadedEnd !== null && source.displaced[loadedEnd] > 0 && (
        <p className="hint">
          RWY {source.idents[loadedEnd]} threshold is displaced {source.displaced[loadedEnd]} m.
        </p>
      )}
      <p className="hint">Data from OurAirports, not official. Check it against the AIP.</p>
    </div>
  )
}
