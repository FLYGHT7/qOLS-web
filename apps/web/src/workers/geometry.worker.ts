/// Computes OLS surfaces off the main thread with the same dispatcher the API uses.
import { calculateSurface, type SurfaceFeature, type SurfaceRequest } from '@ols/geometry'

export interface CalcRequestMessage {
  id: number
  request: SurfaceRequest
}
export type CalcResponseMessage =
  | { id: number; features: SurfaceFeature[] }
  | { id: number; error: string }

// The app's tsconfig uses the DOM lib; describe just the worker scope we need.
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<CalcRequestMessage>) => void) | null
  postMessage(message: CalcResponseMessage): void
}

/** Rejects NaN/Infinity anywhere in the params (an empty form field becomes NaN). */
function allFinite(v: unknown): boolean {
  if (typeof v === 'number') return Number.isFinite(v)
  if (v && typeof v === 'object') return Object.values(v).every(allFinite)
  return true
}

ctx.onmessage = (e) => {
  const { id, request } = e.data
  try {
    if (!allFinite(request.params)) throw new Error('All parameters must be finite numbers')
    ctx.postMessage({ id, features: calculateSurface(request) })
  } catch (err) {
    ctx.postMessage({ id, error: err instanceof Error ? err.message : String(err) })
  }
}
