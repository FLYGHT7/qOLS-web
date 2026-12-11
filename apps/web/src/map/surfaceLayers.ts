import * as Cesium from 'cesium'
import type { SurfaceFeature } from '@ols/geometry'
import type { SurfaceType } from '@/types/surfaces'
import { projectedToWGS84 } from './projection'
import { layerStyles } from './layerStyles'
import { diffLayers, type BuiltLayer } from './layerDiff'
import { layersOf, typeOf, type LayerId, type Results } from '@/lib/layers'

/** Pick id attached to every surface geometry instance (scene.pick(...).id). */
export interface SurfacePick {
  kind: 'surface'
  surfaceType: SurfaceType
  label: string
}

export function isSurfacePick(id: unknown): id is SurfacePick {
  return typeof id === 'object' && id !== null && (id as SurfacePick).kind === 'surface'
}

/**
 * How OLS heights (AMSL) become drawn heights. Cesium works in WGS84 ellipsoidal heights:
 * h = AMSL + geoidN. Terrain exaggeration is applied by Cesium only to the globe, as
 * h' = (h - relativeHeight) * exaggeration + relativeHeight (GlobeVS.glsl), so the same
 * transform is applied to surface vertices to keep surface/terrain intersections true.
 */
export interface HeightTransform {
  geoidN: number
  exaggeration: number
  relativeHeight: number
}

interface Layer extends BuiltLayer<SurfaceFeature[]> {
  fill: Cesium.Primitive
  outline: Cesium.Primitive
  positions: Cesium.Cartesian3[]
}

/**
 * OLS surfaces as GPU primitives: one batched fill primitive and one outline primitive per
 * calculated result. Visibility is `primitive.show` (no rebuild); only recalculated layers are rebuilt.
 */
export class SurfaceLayers {
  private readonly viewer: Cesium.Viewer
  private readonly root: Cesium.PrimitiveCollection
  private readonly layers = new Map<LayerId, Layer>()

  constructor(viewer: Cesium.Viewer) {
    this.viewer = viewer
    this.root = viewer.scene.primitives.add(new Cesium.PrimitiveCollection())
  }

  /**
   * Bring the drawn layers in line with the store. Returns the surface types that were
   * (re)built, so the caller can fly the camera to new results only.
   */
  sync(
    results: Results,
    visibility: Partial<Record<LayerId, boolean>>,
    wkid: number,
    height: HeightTransform,
    order: readonly SurfaceType[],
    opacity = 1,
  ): LayerId[] {
    const ids = order.flatMap((type) => layersOf(results, type))
    const key = `${wkid}|${height.geoidN}|${height.exaggeration}|${height.relativeHeight}|${opacity}`
    const { remove, create } = diffLayers(this.layers, results, key, ids)
    if (create.length) {
      // Geometry is built during the next render: measure sync() → first frame that shows it.
      const t0 = performance.now()
      const off = this.viewer.scene.postRender.addEventListener(() => {
        off()
        performance.measure('draw', { start: t0, end: performance.now() })
      })
    }
    for (const id of remove) this.remove(id)
    for (const id of create) {
      this.layers.set(id, this.build(typeOf(id), results[id]!, key, wkid, height, opacity))
    }
    // Keep render order (first = bottom) after rebuilding some layers.
    if (create.length) {
      for (const id of ids) {
        const layer = this.layers.get(id)
        if (layer) {
          this.root.raiseToTop(layer.fill)
          this.root.raiseToTop(layer.outline)
        }
      }
    }
    for (const [id, layer] of this.layers) {
      const show = visibility[id] ?? true
      layer.fill.show = show
      layer.outline.show = show
    }
    this.viewer.scene.requestRender()
    return create
  }

  /** Bounding sphere of the given layers, to fly the camera to freshly calculated surfaces. */
  boundingSphere(ids: readonly LayerId[]): Cesium.BoundingSphere | undefined {
    const points = ids.flatMap((id) => this.layers.get(id)?.positions ?? [])
    return points.length ? Cesium.BoundingSphere.fromPoints(points) : undefined
  }

  destroy(): void {
    for (const id of [...this.layers.keys()]) this.remove(id)
    this.viewer.scene.primitives.remove(this.root)
  }

  private build(type: SurfaceType, features: SurfaceFeature[], key: string, wkid: number, height: HeightTransform, opacity: number): Layer {
    const style = layerStyles[type]
    const fillColor = Cesium.ColorGeometryInstanceAttribute.fromColor(
      Cesium.Color.fromCssColorString(style['fill-color']).withAlpha(style['fill-opacity'] * opacity),
    )
    const lineColor = Cesium.ColorGeometryInstanceAttribute.fromColor(
      Cesium.Color.fromCssColorString(style['fill-outline-color']),
    )
    const { geoidN, exaggeration, relativeHeight } = height
    const toCartesian = (ring: SurfaceFeature['geometry'][number]) =>
      ring.map((p) => {
        const [lng, lat] = projectedToWGS84(p.x, p.y, wkid)
        const ellipsoidal = p.z + geoidN
        return Cesium.Cartesian3.fromDegrees(lng, lat, (ellipsoidal - relativeHeight) * exaggeration + relativeHeight)
      })

    const fills: Cesium.GeometryInstance[] = []
    const lines: Cesium.GeometryInstance[] = []
    const positions: Cesium.Cartesian3[] = []
    for (const feature of features) {
      const [outer, ...holes] = feature.geometry.map(toCartesian)
      if (!outer || outer.length < 3) continue
      positions.push(...outer)
      const id: SurfacePick = { kind: 'surface', surfaceType: type, label: feature.label }
      fills.push(
        new Cesium.GeometryInstance({
          id,
          geometry: new Cesium.PolygonGeometry({
            polygonHierarchy: new Cesium.PolygonHierarchy(
              outer,
              holes.map((h) => new Cesium.PolygonHierarchy(h)),
            ),
            perPositionHeight: true,
            vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT,
          }),
          attributes: { color: fillColor },
        }),
      )
      for (const ring of [outer, ...holes]) {
        lines.push(
          new Cesium.GeometryInstance({
            id,
            geometry: new Cesium.PolylineGeometry({
              positions: [...ring, ring[0]],
              width: 1.5,
              arcType: Cesium.ArcType.NONE,
              vertexFormat: Cesium.PolylineColorAppearance.VERTEX_FORMAT,
            }),
            attributes: { color: lineColor },
          }),
        )
      }
    }

    // Synchronous build: a layer has a few hundred vertices, so this takes milliseconds and
    // avoids waiting on worker-built geometry under requestRenderMode.
    const fill = this.root.add(
      new Cesium.Primitive({
        geometryInstances: fills,
        appearance: new Cesium.PerInstanceColorAppearance({ translucent: true, closed: false }),
        asynchronous: false,
      }),
    ) as Cesium.Primitive
    const outline = this.root.add(
      new Cesium.Primitive({
        geometryInstances: lines,
        appearance: new Cesium.PolylineColorAppearance({ translucent: false }),
        asynchronous: false,
      }),
    ) as Cesium.Primitive
    return { features, key, fill, outline, positions }
  }

  private remove(id: LayerId): void {
    const layer = this.layers.get(id)
    if (!layer) return
    this.root.remove(layer.fill)
    this.root.remove(layer.outline)
    this.layers.delete(id)
  }
}
