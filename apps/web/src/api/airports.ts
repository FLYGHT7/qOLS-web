import { API_BASE } from '@/lib/apiBase'
import type { Airport } from '@/lib/airportRunway'

export interface AirportMatch {
  icao: string
  name: string
  country: string
  iata: string
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE}/api/airports${path}`, { signal })
  if (!res.ok) throw new Error(`Airport data unavailable (HTTP ${res.status})`)
  return res.json() as Promise<T>
}

export const searchAirports = (q: string, signal: AbortSignal) =>
  get<{ matches: AirportMatch[] }>(`?q=${encodeURIComponent(q)}`, signal).then((r) => r.matches)

export const fetchAirport = (icao: string) => get<Airport>(`/${encodeURIComponent(icao)}`)
