import type { SurfaceFeature } from '@ols/geometry'
import type { SurfaceType } from '@/types/surfaces'

/**
 * A surface type can hold several calculated results. The first is identified by the type itself
 * (`approach`), the rest as `approach#2`, `approach#3`…
 */
export type LayerId = SurfaceType | `${SurfaceType}#${number}`

export interface LayerMeta {
  /** What it was calculated for, e.g. "CAT I · code 4 · THR 1 → 2". */
  note: string
  params: unknown
}

export type Results = Partial<Record<LayerId, SurfaceFeature[]>>
export type Meta = Partial<Record<LayerId, LayerMeta>>

export const typeOf = (id: LayerId): SurfaceType => id.split('#')[0] as SurfaceType
export const numberOf = (id: LayerId): number => Number(id.split('#')[1] ?? 1)
const idFor = (type: SurfaceType, n: number): LayerId => (n === 1 ? type : `${type}#${n}`)

/** The results of one surface type, oldest first. */
export function layersOf(results: Results, type: SurfaceType): LayerId[] {
  return (Object.keys(results) as LayerId[])
    .filter((id) => typeOf(id) === type && results[id]?.length)
    .sort((a, b) => numberOf(a) - numberOf(b))
}

export function nextLayerId(results: Results, type: SurfaceType): LayerId {
  const used = layersOf(results, type).map(numberOf)
  return idFor(type, used.length ? Math.max(...used) + 1 : 1)
}

// ── Saved projects keep one row per surface type ────────────────────────

interface Packed {
  layers: { id: LayerId; note: string; params: unknown; count: number }[]
}

export function packLayers(results: Results, meta: Meta) {
  const types = [...new Set((Object.keys(results) as LayerId[]).filter((id) => results[id]?.length).map(typeOf))]
  return types.map((surfaceType) => {
    const ids = layersOf(results, surfaceType)
    const params: Packed = {
      layers: ids.map((id) => ({ id, note: meta[id]?.note ?? '', params: meta[id]?.params ?? null, count: results[id]!.length })),
    }
    return { surfaceType, params, features: ids.flatMap((id) => results[id]!) }
  })
}

export function restoreLayers(type: SurfaceType, params: unknown, features: SurfaceFeature[]) {
  const layers = (params as Partial<Packed> | null)?.layers
  if (!Array.isArray(layers)) return [{ id: type as LayerId, features, note: '', params: null }]
  let from = 0
  return layers.map((l) => ({ id: l.id, features: features.slice(from, (from += l.count)), note: l.note, params: l.params }))
}
