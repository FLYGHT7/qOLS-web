import { useEffect, useRef, useState } from 'react'
import * as Cesium from 'cesium'
import { useSurfaceStore } from '@/store/surfaceStore'
import { useLayerStore } from '@/store/layerStore'
import { useDrawStore } from '@/store/drawStore'
import { useGeometryLayerStore } from '@/store/geometryLayerStore'
import { useBasemapStore, BASEMAP_TILE_URLS, type BasemapId } from '@/store/basemapStore'
import { useBuildingStore } from '@/store/buildingStore'
import type { SurfaceType } from '@/types/surfaces'
import { SurfaceLayers, isSurfacePick } from './surfaceLayers'
import { useGeoidSync } from '@/hooks/useGeoidSync'
import { layerStyles, LAYER_ORDER } from './layerStyles'
import MapLegend from '@/components/MapLegend'
import { attachPerfHud } from './perfHud'
import { projectedToWGS84 } from './projection'
import { elevationMismatch, type ElevationMismatch } from './terrainCheck'

/** Basemap imagery layers per viewer: each provider is created once, then only shown/hidden. */
const basemapLayers = new WeakMap<Cesium.Viewer, Map<BasemapId, Cesium.ImageryLayer>>()

/** Scene objects owned by one viewer (outside React state: they are mutable Cesium objects). */
interface SceneParts {
  surfaces: SurfaceLayers
  runways: Cesium.CustomDataSource
  thresholds: Cesium.CustomDataSource
  pending: Cesium.CustomDataSource
  /** Cesium World Terrain, when the ion token is set (it loads asynchronously). */
  terrain?: Cesium.Terrain
}
const sceneParts = new WeakMap<Cesium.Viewer, SceneParts>()

/** Centre of the current view, used to keep the view across 2D/3D morphs. */
function captureView(viewer: Cesium.Viewer): { lon: number; lat: number; height: number } | undefined {
  const canvas = viewer.scene.canvas
  const centre = new Cesium.Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2)
  const ray = viewer.camera.getPickRay(centre)
  const target = (ray && viewer.scene.globe.pick(ray, viewer.scene)) ?? viewer.camera.pickEllipsoid(centre)
  if (!target) return undefined
  const carto = Cesium.Cartographic.fromCartesian(target)
  const height =
    viewer.scene.mode === Cesium.SceneMode.SCENE3D
      ? Cesium.Cartesian3.distance(viewer.camera.positionWC, target)
      : viewer.camera.positionCartographic.height
  return { lon: carto.longitude, lat: carto.latitude, height }
}

export default function MapView({ className }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const viewerRef = useRef<Cesium.Viewer | null>(null)
  const buildingTilesetRef = useRef<Cesium.Cesium3DTileset | null>(null)
  const clickHandlerRef = useRef<Cesium.ScreenSpaceEventHandler | null>(null)
  /** Feature arrays the camera already flew to, so rebuilds for other reasons do not move it. */
  const lastFlownRef = useRef(new Map<SurfaceType, unknown>())

  const results = useSurfaceStore((s) => s.results)
  const visibility = useSurfaceStore((s) => s.visibility)
  const wkid = useLayerStore((s) => s.spatialReferenceWkid)
  const geoidN = useLayerStore((s) => s.geoidN)
  const arpElevation = useLayerStore((s) => s.runwayInput?.arpElevation ?? 0)
  const threshold = useLayerStore((s) => s.runwayInput?.threshold)
  useGeoidSync()

  type Popup = { x: number; y: number; label: string; surfaceType: SurfaceType }
  const [popup, setPopup] = useState<Popup | null>(null)
  /** Threshold elevation far from the ground under it: wrong Z0 or coordinates in the wrong CRS. */
  const [mismatch, setMismatch] = useState<ElevationMismatch | null>(null)

  const drawMode = useDrawStore((s) => s.mode)
  const pendingStart = useDrawStore((s) => s.pendingStart)
  const { runways, thresholds, selectedRunwayId, selectedThresholdId } = useGeometryLayerStore()
  const { addRunway, addThreshold } = useGeometryLayerStore()
  const { setMode, setPendingStart } = useDrawStore()

  const basemap = useBasemapStore((s) => s.basemap)
  const projection = useBasemapStore((s) => s.projection)
  const setProjection = useBasemapStore((s) => s.setProjection)
  const exaggeration = useBasemapStore((s) => s.verticalExaggeration)
  const cycleExaggeration = useBasemapStore((s) => s.cycleVerticalExaggeration)
  // Exaggerate about the aerodrome level (ellipsoidal ARP height) so the runway stays in place.
  const relativeHeight = arpElevation + geoidN

  const buildingEnabled = useBuildingStore((s) => s.enabled)
  const toggleBuildings = useBuildingStore((s) => s.toggleEnabled)

  const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN as string | undefined

  // ── Mount ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return

    // Each Cesium instance needs a FRESH div. When viewer.destroy() terminates
    // WebGL contexts and workers, the container div is left in a dirty state.
    // React StrictMode remounts this effect immediately, and Cesium trying to
    // initialize inside the same container causes InvalidStateError (workers
    // not yet fully terminated). Creating a new child div avoids this.
    const cesiumDiv = document.createElement('div')
    cesiumDiv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
    containerRef.current.appendChild(cesiumDiv)

    if (ionToken) Cesium.Ion.defaultAccessToken = ionToken

    const viewer = new Cesium.Viewer(cesiumDiv, {
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      navigationHelpButton: false,
      baseLayer: false,
      // Render only when something changes (camera, tiles, or an explicit requestRender()).
      // Every programmatic scene change below must call viewer.scene.requestRender().
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
    })
    viewer.scene.globe.tileCacheSize = 300
    // Surfaces are hidden where terrain is in front of them: they visibly cut into hills.
    viewer.scene.globe.depthTestAgainstTerrain = true

    // Credits stay visible: OSM, OpenTopoMap, EOX and Cesium ion all require attribution.

    // Controls (measured: the grabbed ground point stays under the cursor in 3D, tilted 3D and 2D):
    //   Left drag              → pan (grab the map; spins the globe only when zoomed far out)
    //   Right drag / Ctrl+left → tilt and turn
    //   Wheel / pinch          → zoom
    const ctrl = viewer.scene.screenSpaceCameraController
    ctrl.tiltEventTypes = [
      Cesium.CameraEventType.RIGHT_DRAG,
      Cesium.CameraEventType.PINCH,
      { eventType: Cesium.CameraEventType.LEFT_DRAG, modifier: Cesium.KeyboardEventModifier.CTRL },
    ]
    ctrl.zoomEventTypes = [
      Cesium.CameraEventType.WHEEL,
      Cesium.CameraEventType.PINCH,
    ]
    ctrl.rotateEventTypes = [Cesium.CameraEventType.LEFT_DRAG]

    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(-74, 4.5, 5_000_000),
    })

    const terrain = ionToken ? Cesium.Terrain.fromWorldTerrain() : undefined
    if (terrain) viewer.scene.setTerrain(terrain)

    const parts: SceneParts = {
      surfaces: new SurfaceLayers(viewer),
      runways: new Cesium.CustomDataSource('runways'),
      thresholds: new Cesium.CustomDataSource('thresholds'),
      pending: new Cesium.CustomDataSource('pending'),
      terrain,
    }
    void viewer.dataSources.add(parts.runways)
    void viewer.dataSources.add(parts.thresholds)
    void viewer.dataSources.add(parts.pending)
    sceneParts.set(viewer, parts)

    viewerRef.current = viewer
    const detachPerfHud = attachPerfHud(viewer)

    return () => {
      detachPerfHud()
      viewer.destroy()
      viewerRef.current = null
      cesiumDiv.remove()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Basemap sync ───────────────────────────────────────────────────────
  // Each basemap layer is created once and then only shown/hidden. Note: Cesium frees a hidden
  // layer's textures, so switching back re-requests its tiles; they come from the browser's HTTP
  // cache (tile servers send long max-age), not from the network.
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    let layers = basemapLayers.get(viewer)
    if (!layers) {
      layers = new Map()
      basemapLayers.set(viewer, layers)
    }
    if (!layers.has(basemap)) {
      const cfg = BASEMAP_TILE_URLS[basemap]
      const layer = viewer.imageryLayers.addImageryProvider(
        new Cesium.UrlTemplateImageryProvider({
          url: cfg.url,
          subdomains: cfg.subdomains,
          credit: new Cesium.Credit(cfg.credit, true),
          maximumLevel: cfg.maximumLevel,
        }),
      )
      viewer.imageryLayers.lowerToBottom(layer)
      layers.set(basemap, layer)
    }
    for (const [id, layer] of layers) layer.show = id === basemap
    viewer.scene.requestRender()
  }, [basemap])

  // ── Globe / 2D projection toggle ───────────────────────────────────────
  // 3D Tilesets (OSM Buildings) cannot render in SCENE2D — block the morph.
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    const to3D = projection === 'globe' || buildingEnabled
    const target = to3D ? Cesium.SceneMode.SCENE3D : Cesium.SceneMode.SCENE2D
    if (viewer.scene.mode === target) return
    // Keep looking at the same place: morphs otherwise reset the camera to the whole globe.
    const view = captureView(viewer)
    const off = viewer.scene.morphComplete.addEventListener(() => {
      off()
      if (view) {
        viewer.camera.setView({ destination: Cesium.Cartesian3.fromRadians(view.lon, view.lat, view.height) })
      }
      viewer.scene.requestRender()
    })
    if (to3D) viewer.scene.morphTo3D(0.5)
    else viewer.scene.morphTo2D(0.5)
    viewer.scene.requestRender()
  }, [projection, buildingEnabled])

  // ── Cursor for draw mode ──────────────────────────────────────────────
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    viewer.scene.canvas.style.cursor = drawMode !== 'none' ? 'crosshair' : ''
  }, [drawMode])

  // ── OLS surfaces sync ──────────────────────────────────────────────────
  // Only recalculated layers are rebuilt; visibility is primitive.show. The camera flies only
  // to newly calculated surfaces, so hiding/showing a layer never moves the view.
  useEffect(() => {
    const viewer = viewerRef.current
    const parts = viewer && sceneParts.get(viewer)
    if (!viewer || !parts) return
    const height = { geoidN, exaggeration, relativeHeight }
    const created = parts.surfaces.sync(results, visibility, wkid, height, LAYER_ORDER)
    // A height change (geoid, exaggeration) rebuilds every layer: that is not a new result.
    const newResults = created.filter((t) => results[t] !== lastFlownRef.current.get(t))
    for (const t of created) lastFlownRef.current.set(t, results[t])
    if (newResults.length) {
      const sphere = parts.surfaces.boundingSphere(newResults)
      if (sphere) viewer.camera.flyToBoundingSphere(sphere, { duration: 0.8 })
    }
  }, [results, visibility, wkid, geoidN, exaggeration, relativeHeight])

  // ── Threshold elevation vs terrain ─────────────────────────────────────
  const thrX = threshold?.x
  const thrY = threshold?.y
  const thrZ = threshold?.z
  useEffect(() => {
    const viewer = viewerRef.current
    const terrain = viewer && sceneParts.get(viewer)?.terrain
    if (!terrain || thrX === undefined || thrY === undefined || thrZ === undefined) return
    let cancelled = false
    const check = () => {
      let lng: number, lat: number
      try {
        ;[lng, lat] = projectedToWGS84(thrX, thrY, wkid)
      } catch {
        return
      }
      Cesium.sampleTerrainMostDetailed(terrain.provider, [Cesium.Cartographic.fromDegrees(lng, lat)])
        .then(([c]) => { if (!cancelled) setMismatch(elevationMismatch(thrZ, c.height, geoidN)) })
        .catch((err: unknown) => console.warn('Terrain check failed', err))
    }
    if (terrain.ready) check()
    const off = terrain.ready ? undefined : terrain.readyEvent.addEventListener(check)
    return () => { cancelled = true; off?.() }
  }, [thrX, thrY, thrZ, wkid, geoidN])
  const shownMismatch = threshold ? mismatch : null

  // ── Terrain vertical exaggeration (applied to surfaces too, see HeightTransform) ──
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return
    viewer.scene.verticalExaggeration = exaggeration
    viewer.scene.verticalExaggerationRelativeHeight = relativeHeight
    viewer.scene.requestRender()
  }, [exaggeration, relativeHeight])

  // ── Runway / threshold entities sync ──────────────────────────────────
  useEffect(() => {
    const viewer = viewerRef.current
    const parts = viewer && sceneParts.get(viewer)
    if (!viewer || !parts) return

    parts.runways.entities.removeAll()
    parts.thresholds.entities.removeAll()

    for (const rwy of runways) {
      const selected = rwy.id === selectedRunwayId
      const color = selected ? Cesium.Color.YELLOW : Cesium.Color.fromCssColorString('#9ca3af')
      parts.runways.entities.add({
        id: rwy.id,
        polyline: {
          positions: [
            Cesium.Cartesian3.fromDegrees(rwy.start.lng, rwy.start.lat),
            Cesium.Cartesian3.fromDegrees(rwy.end.lng, rwy.end.lat),
          ],
          width: selected ? 6 : 4,
          material: new Cesium.PolylineOutlineMaterialProperty({
            color,
            outlineColor: color.withAlpha(0.3),
            outlineWidth: 4,
          }),
          clampToGround: true,
        },
      })
    }

    for (const thr of thresholds) {
      const selected = thr.id === selectedThresholdId
      parts.thresholds.entities.add({
        id: thr.id,
        position: Cesium.Cartesian3.fromDegrees(thr.position.lng, thr.position.lat),
        point: {
          pixelSize: 12,
          color: selected ? Cesium.Color.fromCssColorString('#3b82f6') : Cesium.Color.fromCssColorString('#6b7280'),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
      })
    }
    viewer.scene.requestRender()
  }, [runways, thresholds, selectedRunwayId, selectedThresholdId])

  // ── Pending draw point ────────────────────────────────────────────────
  useEffect(() => {
    const viewer = viewerRef.current
    const parts = viewer && sceneParts.get(viewer)
    if (!viewer || !parts) return

    parts.pending.entities.removeAll()

    if (pendingStart) {
      parts.pending.entities.add({
        position: Cesium.Cartesian3.fromDegrees(pendingStart.lng, pendingStart.lat),
        point: {
          pixelSize: 12,
          color: Cesium.Color.fromCssColorString('#22c55e'),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
      })
    }
    viewer.scene.requestRender()
  }, [pendingStart])

  // ── Click / draw handler ───────────────────────────────────────────────
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return

    clickHandlerRef.current?.destroy()

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)

    handler.setInputAction((e: { position: Cesium.Cartesian2 }) => {
      // Resolve globe position for draw modes
      const ray = viewer.camera.getPickRay(e.position)
      const globePos = ray ? viewer.scene.globe.pick(ray, viewer.scene) : undefined
      const carto = globePos ? Cesium.Cartographic.fromCartesian(globePos) : undefined
      const lng = carto ? Cesium.Math.toDegrees(carto.longitude) : null
      const lat = carto ? Cesium.Math.toDegrees(carto.latitude) : null

      const { mode, pendingStart: ps } = useDrawStore.getState()
      const gl = useGeometryLayerStore.getState()

      if (mode === 'runway-start' && lng !== null && lat !== null) {
        setPendingStart({ lng, lat })
        setMode('runway-end')
        return
      }
      if (mode === 'runway-end' && ps && lng !== null && lat !== null) {
        addRunway({
          name: `Runway ${gl.runways.length + 1}`,
          start: ps,
          end: { lng, lat },
        })
        setPendingStart(null)
        setMode('none')
        return
      }
      if (mode === 'threshold' && lng !== null && lat !== null) {
        addThreshold({
          name: `THR ${String(gl.thresholds.length + 1).padStart(2, '0')}`,
          position: { lng, lat },
        })
        setMode('none')
        return
      }

      // Picking: surfaces are primitives (id = SurfacePick), runway/threshold are entities.
      const picked = viewer.scene.pick(e.position)
      const id: unknown = picked?.id
      if (isSurfacePick(id)) {
        setPopup({ x: e.position.x, y: e.position.y, label: id.label, surfaceType: id.surfaceType })
        return
      }
      const parts = sceneParts.get(viewer)
      if (id instanceof Cesium.Entity && parts) {
        if (parts.runways.entities.contains(id)) {
          gl.selectRunway(id.id)
          setPopup(null)
          return
        }
        if (parts.thresholds.entities.contains(id)) {
          gl.selectThreshold(id.id)
          setPopup(null)
          return
        }
      }

      setPopup(null)
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

    clickHandlerRef.current = handler

    return () => {
      if (!handler.isDestroyed()) handler.destroy()
      clickHandlerRef.current = null
    }
  }, [addRunway, addThreshold, setMode, setPendingStart])

  // ── Buildings (requires Ion token) ────────────────────────────────────
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer) return

    if (buildingEnabled) {
      // OSM Buildings (3D Tiles) require SCENE3D — force it immediately.
      viewer.scene.morphTo3D(0)

      // If camera is near-nadir (pitch < -70°) tilt to 45° so buildings are visible.
      // Cesium pitch: 0 = horizon, -π/2 ≈ -1.57 rad = straight down.
      if (viewer.camera.pitch < Cesium.Math.toRadians(-70)) {
        const canvas = viewer.scene.canvas
        const center = new Cesium.Cartesian2(canvas.clientWidth / 2, canvas.clientHeight / 2)
        const target =
          viewer.scene.globe.pick(viewer.camera.getPickRay(center)!, viewer.scene) ??
          viewer.camera.pickEllipsoid(center)
        if (target) {
          const dist = Cesium.Cartesian3.distance(viewer.camera.position, target)
          viewer.camera.lookAt(
            target,
            new Cesium.HeadingPitchRange(viewer.camera.heading, Cesium.Math.toRadians(-45), dist * 0.5),
          )
          viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY)
        }
      }

      if (!buildingTilesetRef.current && ionToken) {
        // Lighter streaming: coarser detail far away and at the screen edges, bounded cache.
        Cesium.Cesium3DTileset.fromIonAssetId(96188, {
          maximumScreenSpaceError: 24,
          dynamicScreenSpaceError: true,
          foveatedScreenSpaceError: true,
          cacheBytes: 256 * 1024 * 1024,
        })
          .then((tileset) => {
            viewer.scene.primitives.add(tileset)
            buildingTilesetRef.current = tileset
            tileset.show = true
            viewer.scene.requestRender()
          })
          .catch((err) => console.error('Failed to load OSM buildings:', err))
      } else if (buildingTilesetRef.current) {
        buildingTilesetRef.current.show = true
      }
    } else {
      if (buildingTilesetRef.current) buildingTilesetRef.current.show = false
    }
    viewer.scene.requestRender()
  }, [buildingEnabled, ionToken])

  const btnCls =
    'w-8 h-8 rounded-lg bg-neutral-800/90 border border-neutral-700 hover:bg-neutral-700 ' +
    'text-neutral-200 text-sm flex items-center justify-center transition-colors'

  return (
    <div ref={containerRef} className={`relative ${className ?? ''}`}>
      {/* Map controls toolbar */}
      <div className="absolute left-3 top-1/2 -translate-y-1/2 flex flex-col gap-1 z-10">
        <button
          className={btnCls}
          title="Zoom in"
          onClick={() => viewerRef.current?.camera.zoomIn(500_000)}
        >+</button>
        <button
          className={btnCls}
          title="Zoom out"
          onClick={() => viewerRef.current?.camera.zoomOut(500_000)}
        >−</button>
        <button
          className={btnCls}
          title="Reset view"
          onClick={() => {
            viewerRef.current?.camera.flyHome(1)
          }}
        >↑</button>
        <button
          className={`${btnCls} ${projection === 'globe' ? 'bg-blue-700 border-blue-500 text-white' : ''}`}
          title={projection === 'globe' ? 'Switch to flat map' : 'Switch to globe view'}
          onClick={() => setProjection(projection === 'globe' ? 'mercator' : 'globe')}
        >🌍</button>
        <button
          className={`${btnCls} ${exaggeration > 1 ? 'bg-blue-700 border-blue-500 text-white' : ''} text-[11px] font-semibold`}
          title={`Terrain vertical exaggeration: ${exaggeration}× (click to change)`}
          onClick={cycleExaggeration}
        >{exaggeration}×</button>
        <div className="w-full h-px bg-neutral-700 my-0.5" />
        <button
          className={`${btnCls} ${buildingEnabled ? 'bg-blue-700 border-blue-500 text-white' : ''}`}
          title={buildingEnabled ? 'Ocultar edificios 3D' : 'Mostrar edificios 3D'}
          onClick={toggleBuildings}
        >🏢</button>
      </div>

      {/* Ion token missing banner when buildings requested */}
      {buildingEnabled && !ionToken && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-neutral-900/95 border border-amber-700 rounded-lg px-4 py-2 text-xs text-amber-300 max-w-sm text-center">
          Agrega <code className="font-mono bg-neutral-800 px-1 rounded-sm">VITE_CESIUM_ION_TOKEN</code> en{' '}
          <code className="font-mono bg-neutral-800 px-1 rounded-sm">.env.local</code> para ver edificios 3D
        </div>
      )}

      {/* Terrain needs the Cesium ion token: without it surfaces cannot be checked against hills */}
      {!ionToken && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-neutral-900/95 border border-amber-700 rounded-lg px-4 py-2 text-xs text-amber-300 max-w-sm text-center">
          Terreno 3D requiere <code className="font-mono bg-neutral-800 px-1 rounded-sm">VITE_CESIUM_ION_TOKEN</code>
        </div>
      )}

      {/* Threshold far from the ground: the 3D comparison against terrain would be meaningless */}
      {shownMismatch && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-neutral-900/95 border border-red-700 rounded-lg px-4 py-2 text-xs text-red-300 max-w-md text-center">
          El umbral está a {shownMismatch.thresholdM.toFixed(0)} m, pero el terreno debajo está a ~{shownMismatch.terrainM.toFixed(0)} m
          (diferencia {Math.abs(shownMismatch.thresholdM - shownMismatch.terrainM).toFixed(0)} m).
          Revisa Z0 o el CRS de las coordenadas.
        </div>
      )}

      {/* Active surface legend */}
      <MapLegend />

      {/* Surface click popup */}
      {popup && (
        <div
          className="absolute z-20 pointer-events-auto"
          style={{ left: popup.x + 12, top: popup.y - 40 }}
        >
          <div className="bg-neutral-900/95 backdrop-blur-xs border border-neutral-600 rounded-lg px-3 py-2 shadow-xl flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-xs shrink-0"
              style={{
                backgroundColor: layerStyles[popup.surfaceType]['fill-color'],
                boxShadow: `0 0 0 1px ${layerStyles[popup.surfaceType]['fill-outline-color']}`,
              }}
            />
            <span className="text-xs text-white font-medium">{popup.label}</span>
            <button
              onClick={() => setPopup(null)}
              className="ml-1 text-neutral-500 hover:text-white text-xs leading-none"
              title="Close"
            >✕</button>
          </div>
        </div>
      )}
    </div>
  )
}
