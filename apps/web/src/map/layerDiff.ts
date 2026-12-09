/** What a drawn layer was built from: its feature array (by identity) and a build key. */
export interface BuiltLayer<F> {
  features: F
  /** Inputs that change the drawn geometry besides the features (e.g. CRS and geoid offset). */
  key: string
}

export interface LayerDiff<T> {
  /** Layers to destroy: gone from results, recalculated (new array), or built with another key. */
  remove: T[]
  /** Layers to build, in render order. */
  create: T[]
}

/**
 * Decide which layers must be rebuilt. Visibility is not part of the diff: it is applied
 * with `show`, so hiding or showing a layer never rebuilds anything.
 */
export function diffLayers<T extends string, F extends readonly unknown[]>(
  built: ReadonlyMap<T, BuiltLayer<F>>,
  results: Partial<Record<T, F>>,
  key: string,
  order: readonly T[],
): LayerDiff<T> {
  const remove: T[] = []
  for (const [type, layer] of built) {
    const features = results[type]
    if (!features || features.length === 0 || features !== layer.features || layer.key !== key) {
      remove.push(type)
    }
  }
  const create = order.filter((type) => {
    const features = results[type]
    if (!features || features.length === 0) return false
    return !built.has(type) || remove.includes(type)
  })
  return { remove, create }
}
