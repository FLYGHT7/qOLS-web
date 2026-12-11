import * as Cesium from 'cesium'
import { levelLabels, type SurfaceFeature } from '@ols/geometry'
import type { LayerId, Results } from '@/lib/layers'
import { projectedToWGS84 } from './projection'
import type { HeightTransform } from './surfaceLayers'

/** Farther than this the labels would pile on top of each other. */
const VISIBLE_UP_TO_M = 80_000

/** Surface heights (AMSL) written on the level edges of every visible result. */
export class HeightLabels {
  private readonly viewer: Cesium.Viewer
  private readonly labels: Cesium.LabelCollection

  constructor(viewer: Cesium.Viewer) {
    this.viewer = viewer
    this.labels = viewer.scene.primitives.add(new Cesium.LabelCollection({ scene: viewer.scene }))
  }

  sync(
    results: Results,
    visibility: Partial<Record<LayerId, boolean>>,
    wkid: number,
    { geoidN, exaggeration, relativeHeight }: HeightTransform,
  ): void {
    this.labels.removeAll()
    const written = new Set<string>()
    for (const [id, features] of Object.entries(results) as [LayerId, SurfaceFeature[]][]) {
      if (visibility[id] === false) continue
      for (const { x, y, z } of levelLabels(features)) {
        // Surfaces often share edges: write each height once per place.
        const key = `${Math.round(x / 100)},${Math.round(y / 100)},${Math.round(z)}`
        if (written.has(key)) continue
        written.add(key)
        const [lng, lat] = projectedToWGS84(x, y, wkid)
        this.labels.add({
          position: Cesium.Cartesian3.fromDegrees(lng, lat, (z + geoidN - relativeHeight) * exaggeration + relativeHeight),
          text: `${Math.round(z)} m`,
          font: '600 12px sans-serif',
          fillColor: Cesium.Color.WHITE,
          showBackground: true,
          backgroundColor: Cesium.Color.BLACK.withAlpha(0.65),
          horizontalOrigin: Cesium.HorizontalOrigin.CENTER,
          verticalOrigin: Cesium.VerticalOrigin.CENTER,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, VISIBLE_UP_TO_M),
        })
      }
    }
    this.viewer.scene.requestRender()
  }
}
