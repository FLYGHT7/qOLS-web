/**
 * Where the map terrain rises above a calculated surface, painted red on the ground so obstacles
 * stay visible (the surface itself is hidden inside the hill there).
 */
import * as Cesium from 'cesium'
import { surfaceGrid, type ConicalShape, type GridCell, type RunwayInput, type SurfaceFeature } from '@ols/geometry'
import { typeOf, type LayerId, type Meta, type Results } from '@/lib/layers'
import { projectedToWGS84 } from './projection'

/** Terrain this little above a surface is within the noise of the terrain model. */
export const PENETRATION_TOLERANCE_M = 5
/** Terrain detail used for the comparison (~20–40 m between samples). */
const TERRAIN_LEVEL = 12

export interface PenetrationSummary {
  /** The features it was computed for: a recalculated layer has a stale summary until recomputed. */
  features: SurfaceFeature[]
  /** Highest terrain above the surface (m); 0 when none exceeds the tolerance. */
  maxOverM: number
}

interface ConicalParams {
  runway?: RunwayInput
  radiusM?: number
  heightM?: number
  innerRadiusM?: number
  ihRadiusM?: number
  conicRadiusM?: number
  conicHeightM?: number
  slopePct?: number
}

function conicalShape(id: LayerId, params: unknown): ConicalShape | null {
  const p = (params ?? {}) as ConicalParams
  const combined = typeOf(id) === 'innerHorizontalConical'
  const innerRadiusM = combined ? p.ihRadiusM : p.innerRadiusM
  const radiusM = combined ? p.conicRadiusM : p.radiusM
  const topM = combined ? p.conicHeightM : p.heightM
  if (!p.runway || innerRadiusM === undefined || radiusM === undefined || topM === undefined) return null
  return {
    axis: [p.runway.centerlineStart, p.runway.centerlineEnd],
    innerRadiusM,
    radiusM,
    topM,
    slopePct: p.slopePct ?? 5,
  }
}

/** Grid of one result, with the conical part sampled on its real slope. */
function gridOf(id: LayerId, features: SurfaceFeature[], params: unknown) {
  const type = typeOf(id)
  const isConical = (f: SurfaceFeature) => type === 'conical' || (type === 'innerHorizontalConical' && /conical/i.test(f.label))
  const shape = conicalShape(id, params)
  const flat = surfaceGrid(features.filter((f) => !isConical(f)), {})
  // Without its parameters (old saved projects) a conical cannot be checked against its slope.
  const sloped = shape ? surfaceGrid(features.filter(isConical), { conical: shape }) : { cells: [], spacingM: 0 }
  return [flat, sloped].filter((g) => g.cells.length)
}

async function overTerrain(
  provider: Cesium.TerrainProvider,
  cells: GridCell[],
  wkid: number,
  geoidN: number,
) {
  const points = cells.map((c) => Cesium.Cartographic.fromDegrees(...projectedToWGS84(c.x, c.y, wkid)))
  await Cesium.sampleTerrain(provider, TERRAIN_LEVEL, points)
  return cells
    .map((cell, i) => ({ cell, overM: points[i].height - geoidN - cell.z }))
    .filter((r) => r.overM > PENETRATION_TOLERANCE_M)
}

interface Entry {
  features: SurfaceFeature[]
  geoidN: number
  show: boolean
  primitive?: Cesium.GroundPrimitive
}

export class PenetrationLayers {
  private readonly viewer: Cesium.Viewer
  private readonly entries = new Map<LayerId, Entry>()

  constructor(viewer: Cesium.Viewer) {
    this.viewer = viewer
  }

  sync(
    results: Results,
    meta: Meta,
    visibility: Partial<Record<LayerId, boolean>>,
    wkid: number,
    geoidN: number,
    provider: Cesium.TerrainProvider | null,
    report: (id: LayerId, summary: PenetrationSummary) => void,
  ): void {
    for (const [id, entry] of this.entries) {
      if (provider && results[id] === entry.features && entry.geoidN === geoidN) continue
      if (entry.primitive) this.viewer.scene.groundPrimitives.remove(entry.primitive)
      this.entries.delete(id)
    }
    for (const [id, features] of Object.entries(results) as [LayerId, SurfaceFeature[]][]) {
      const show = visibility[id] ?? true
      const known = this.entries.get(id)
      if (known) {
        known.show = show
        if (known.primitive) known.primitive.show = show
      } else if (provider) {
        const entry: Entry = { features, geoidN, show }
        this.entries.set(id, entry)
        void this.build(id, entry, meta[id]?.params, wkid, provider, report)
      }
    }
    this.viewer.scene.requestRender()
  }

  private async build(
    id: LayerId,
    entry: Entry,
    params: unknown,
    wkid: number,
    provider: Cesium.TerrainProvider,
    report: (id: LayerId, summary: PenetrationSummary) => void,
  ) {
    try {
      const color = Cesium.ColorGeometryInstanceAttribute.fromColor(Cesium.Color.RED.withAlpha(0.55))
      const squares: Cesium.GeometryInstance[] = []
      let maxOverM = 0
      for (const { cells, spacingM } of gridOf(id, entry.features, params)) {
        const half = spacingM / 2
        for (const { cell, overM } of await overTerrain(provider, cells, wkid, entry.geoidN)) {
          maxOverM = Math.max(maxOverM, overM)
          const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([dx, dy]) =>
            projectedToWGS84(cell.x + dx * half, cell.y + dy * half, wkid),
          )
          squares.push(
            new Cesium.GeometryInstance({
              geometry: new Cesium.PolygonGeometry({
                polygonHierarchy: new Cesium.PolygonHierarchy(Cesium.Cartesian3.fromDegreesArray(corners)),
              }),
              attributes: { color },
            }),
          )
        }
      }
      await Cesium.GroundPrimitive.initializeTerrainHeights()
      // Superseded while sampling (recalculated or removed): drop it.
      if (this.viewer.isDestroyed() || this.entries.get(id) !== entry) return
      if (squares.length) {
        entry.primitive = this.viewer.scene.groundPrimitives.add(
          new Cesium.GroundPrimitive({
            geometryInstances: squares,
            appearance: new Cesium.PerInstanceColorAppearance({ flat: true, translucent: true }),
            asynchronous: false,
          }),
        ) as Cesium.GroundPrimitive
        entry.primitive.show = entry.show
      }
      report(id, { features: entry.features, maxOverM: Math.round(maxOverM) })
      this.viewer.scene.requestRender()
    } catch (err) {
      console.warn(`Terrain comparison failed for ${id}`, err)
    }
  }
}
