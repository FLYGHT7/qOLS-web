import { supabase } from '@/lib/supabase'
import type { SurfaceFeature } from '@/geometry/types'
import type { SurfaceType } from '@/types/surfaces'
import type { RunwayClassification, AerodromeCode } from '@/types/api'
import { featuresToGeoJSON } from '@/map/surfaceGeoJSON'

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

// ── Projects ──────────────────────────────────────────────────────────────────

export async function createProject(data: {
  name: string
  wkid: number
  classification: RunwayClassification
  code: AerodromeCode
  arpElevation: number
  runwayGeojson: unknown
}): Promise<OlsProject> {
  const { data: row, error } = await supabase
    .from('ols_projects')
    .insert({
      name: data.name,
      wkid: data.wkid,
      classification: data.classification,
      code: data.code,
      arp_elevation: data.arpElevation,
      runway_geojson: data.runwayGeojson,
    })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return row as OlsProject
}

export async function listProjects(): Promise<OlsProject[]> {
  const { data, error } = await supabase
    .from('ols_projects')
    .select('*')
    .order('updated_at', { ascending: false })

  if (error) throw new Error(error.message)
  return (data ?? []) as OlsProject[]
}

export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from('ols_projects').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export async function loadProjectCalculations(projectId: string): Promise<OlsCalculation[]> {
  const { data, error } = await supabase
    .from('ols_calculations')
    .select('id, project_id, surface_type, params, features, created_at')
    .eq('project_id', projectId)

  if (error) throw new Error(error.message)
  return (data ?? []) as OlsCalculation[]
}

// ── Calculations ──────────────────────────────────────────────────────────────

/**
 * Upsert a surface calculation.
 * Calls the `upsert_calculation` RPC which stores both the raw UTM features (JSONB)
 * and a WGS84 MultiPolygon geometry (PostGIS) built from the GeoJSON FeatureCollection.
 */
export async function saveCalculation(
  projectId: string,
  surfaceType: SurfaceType,
  params: unknown,
  features: SurfaceFeature[],
  wkid: number,
): Promise<string> {
  const geojsonFc = featuresToGeoJSON(features, wkid)

  const { data, error } = await supabase.rpc('upsert_calculation', {
    p_project_id: projectId,
    p_surface_type: surfaceType,
    p_params: params,
    p_features: features,
    p_geojson_fc: geojsonFc,
  })

  if (error) throw new Error(error.message)
  return data as string
}
