import * as Cesium from 'cesium'
import type { SurfaceFeature } from '@/geometry/types'
import type { SurfaceType } from '@/types/surfaces'
import { utmToWGS84 } from './projection'
import { layerStyles } from './layerStyles'

const SURFACE_TYPE_PROP = 'surfaceType'
const ENTITY_TYPE_PROP = 'entityType'

/** Remove all surface entities for a given type, then add new ones. */
export function syncSurfaceEntities(
  viewer: Cesium.Viewer,
  type: SurfaceType,
  features: SurfaceFeature[],
  visible: boolean,
  wkid: number,
): void {
  const now = Cesium.JulianDate.now()
  const toRemove = viewer.entities.values.filter(
    (e) => e.properties?.getValue(now)?.[SURFACE_TYPE_PROP] === type,
  )
  toRemove.forEach((e) => viewer.entities.remove(e))

  if (!visible || features.length === 0) return

  const style = layerStyles[type]
  const fill = Cesium.Color.fromCssColorString(style['fill-color']).withAlpha(style['fill-opacity'])
  const outline = Cesium.Color.fromCssColorString(style['fill-outline-color'])

  for (const feature of features) {
    for (const ring of feature.geometry) {
      const positions = ring.map((pt) => {
        const [lng, lat] = utmToWGS84(pt.x, pt.y, wkid)
        return Cesium.Cartesian3.fromDegrees(lng, lat, pt.z)
      })
      viewer.entities.add({
        properties: { [SURFACE_TYPE_PROP]: type, label: feature.label },
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(positions),
          perPositionHeight: true,
          material: fill,
          outline: true,
          outlineColor: outline,
          outlineWidth: 1.5,
        },
      })
    }
  }
}

/** Remove all OLS surface entities (identified by having the surfaceType property). */
export function clearAllSurfaceEntities(viewer: Cesium.Viewer): void {
  const now = Cesium.JulianDate.now()
  const toRemove = viewer.entities.values.filter(
    (e) => e.properties?.getValue(now)?.[SURFACE_TYPE_PROP] !== undefined,
  )
  toRemove.forEach((e) => viewer.entities.remove(e))
}

/** Remove all entities with a given entityType property value. */
export function clearEntitiesByType(viewer: Cesium.Viewer, entityType: string): void {
  const now = Cesium.JulianDate.now()
  const toRemove = viewer.entities.values.filter(
    (e) => e.properties?.getValue(now)?.[ENTITY_TYPE_PROP] === entityType,
  )
  toRemove.forEach((e) => viewer.entities.remove(e))
}

export { SURFACE_TYPE_PROP, ENTITY_TYPE_PROP }
