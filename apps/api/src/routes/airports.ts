import { Router } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

/** [ident, latitude, longitude, elevation (m) or null, displaced threshold (m)] */
type RawEnd = [string, number, number, number | null, number]
/** [icao, name, country, iata, aerodrome elevation (m) or null, runways] */
type RawAirport = [string, string, string, string, number | null, [RawEnd, RawEnd][]]

interface Dataset {
  source: string
  date: string
  airports: RawAirport[]
}

let loading: Promise<{ data: Dataset; names: string[] }> | undefined

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()

function dataset() {
  loading ??= readFile(join(import.meta.dirname, '..', 'data', 'airports.json'), 'utf-8').then((text) => {
    const data = JSON.parse(text) as Dataset
    return { data, names: data.airports.map((a) => fold(a[1])) }
  })
  return loading
}

const MAX_MATCHES = 8

const router = Router()

/** Matches by ICAO or IATA code first, then by name. */
router.get('/', async (req, res, next) => {
  const q = typeof req.query.q === 'string' ? fold(req.query.q.trim()) : ''
  if (q.length < 2 || q.length > 60) {
    res.status(400).json({ error: 'Type at least 2 characters' })
    return
  }
  try {
    const { data, names } = await dataset()
    const ranked = data.airports.flatMap((a, i) => {
      const rank = a[0] === q || a[3] === q ? 0 : a[0].startsWith(q) ? 1 : names[i].includes(q) ? 2 : -1
      return rank < 0 ? [] : [{ rank, a }]
    })
    ranked.sort((x, y) => x.rank - y.rank || y.a[5].length - x.a[5].length)
    res.json({ matches: ranked.slice(0, MAX_MATCHES).map(({ a }) => ({ icao: a[0], name: a[1], country: a[2], iata: a[3] })) })
  } catch (err) {
    next(err)
  }
})

router.get('/:icao', async (req, res, next) => {
  try {
    const { data } = await dataset()
    const found = data.airports.find((a) => a[0] === req.params.icao.toUpperCase())
    if (!found) {
      res.status(404).json({ error: 'Airport not found' })
      return
    }
    const [icao, name, country, iata, elevationM, runways] = found
    const end = ([ident, lat, lon, elev, displacedM]: RawEnd) => ({ ident, lat, lon, elevationM: elev, displacedM })
    res.json({
      icao, name, country, iata, elevationM,
      source: data.source,
      date: data.date,
      runways: runways.map(([le, he]) => ({ ends: [end(le), end(he)] })),
    })
  } catch (err) {
    next(err)
  }
})

export default router
