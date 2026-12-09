import type { SurfaceFeature } from '@/geometry/types'
import { API_BASE } from '@/lib/apiBase'

interface CalculateResponse {
  features: SurfaceFeature[]
}

export async function postCalculate(surface: string, params: unknown): Promise<SurfaceFeature[]> {
  const res = await fetch(`${API_BASE}/api/calculate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ surface, params }),
  })

  if (!res.ok) {
    const body = await res.json().catch(() => null)
    const msg = body?.error
      ? typeof body.error === 'string' ? body.error : JSON.stringify(body.error)
      : `HTTP ${res.status}`
    throw new Error(msg)
  }

  const data: CalculateResponse = await res.json()
  return data.features
}
