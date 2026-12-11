import * as Cesium from 'cesium'
import { formatAngle } from '@/lib/dms'
import { useBasemapStore } from '@/store/basemapStore'
import { useLayerStore } from '@/store/layerStore'
import { projectedToWGS84 } from './projection'

/** The geoid of the runway is only right near it. */
const GEOID_RANGE_M = 100_000

/** Write the position under the mouse, and near the runway its ground height (AMSL), into `out`. */
export function attachCursorReadout(viewer: Cesium.Viewer, out: HTMLElement): () => void {
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  const mouse = new Cesium.Cartesian2()
  let frame = 0

  function write() {
    frame = 0
    const ray = viewer.camera.getPickRay(mouse)
    const hit = ray && viewer.scene.globe.pick(ray, viewer.scene)
    if (!hit) {
      out.textContent = ''
      return
    }
    const at = Cesium.Cartographic.fromCartesian(hit)
    let text = `${formatAngle(Cesium.Math.toDegrees(at.latitude), 'lat')}  ${formatAngle(Cesium.Math.toDegrees(at.longitude), 'lon')}`

    const { runwayInput, spatialReferenceWkid, geoidN, geoidReady } = useLayerStore.getState()
    if (runwayInput && geoidReady) {
      const thr = projectedToWGS84(runwayInput.threshold.x, runwayInput.threshold.y, spatialReferenceWkid)
      if (Cesium.Cartesian3.distance(Cesium.Cartesian3.fromDegrees(...thr), hit) < GEOID_RANGE_M) {
        // Undo the vertical exaggeration the terrain is drawn with.
        const { verticalExaggeration, verticalExaggerationRelativeHeight: ref } = viewer.scene
        const height = (at.height - ref) / verticalExaggeration + ref
        if (useBasemapStore.getState().projection === 'globe') text += `  ·  ground ${Math.round(height - geoidN)} m`
      }
    }
    out.textContent = text
  }

  handler.setInputAction((e: { endPosition: Cesium.Cartesian2 }) => {
    Cesium.Cartesian2.clone(e.endPosition, mouse)
    frame ||= requestAnimationFrame(write)
  }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

  return () => {
    cancelAnimationFrame(frame)
    handler.destroy()
  }
}
