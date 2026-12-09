import type { SurfaceFeature } from '@ols/geometry'
import type { SurfaceType } from '@/types/surfaces'
import type { RunwayClassification, AerodromeCode } from '@/types/api'
import { API_BASE } from '@/lib/apiBase'
import { ownerToken } from '@/lib/ownerToken'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface OlsProject {
  id: string
  name: string
  wkid: number
  classification: string
  code: string
  arp_elevation: number
  runway_geojson: unknown
  created_at: string
  updated_at: string
}

export interface OlsCalculation {
  id: string
  project_id: string
  surface_type: string
  params: unknown
  features: SurfaceFeature[]
  created_at: string
}

// ── HTTP helper ───────────────────────────────────────────────────────────────

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}/api/projects${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', 'X-Owner-Token': ownerToken(), ...init.headers },
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    const msg = body?.error
      ? typeof body.error === 'string' ? body.error : JSON.stringify(body.error)
      : `HTTP ${res.status}`
    throw new Error(msg)
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

// ── Projects ──────────────────────────────────────────────────────────────────

export const createProject = (data: {
  name: string
  wkid: number
  classification: RunwayClassification
  code: AerodromeCode
  arpElevation: number
  runwayGeojson: unknown
}) => api<OlsProject>('', { method: 'POST', body: JSON.stringify(data) })

export const listProjects = () => api<OlsProject[]>('')

export const deleteProject = (id: string) =>
  api<void>(`/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const loadProjectCalculations = (projectId: string) =>
  api<OlsCalculation[]>(`/${encodeURIComponent(projectId)}/calculations`)

// ── Calculations ──────────────────────────────────────────────────────────────

/** Upsert the calculated features of one surface (one row per project + surface type). */
export async function saveCalculation(
  projectId: string,
  surfaceType: SurfaceType,
  params: unknown,
  features: SurfaceFeature[],
): Promise<string> {
  const r = await api<{ id: string }>(
    `/${encodeURIComponent(projectId)}/calculations/${surfaceType}`,
    { method: 'PUT', body: JSON.stringify({ params, features }) },
  )
  return r.id
}
