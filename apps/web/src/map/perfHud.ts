import type * as Cesium from 'cesium'

/**
 * Performance HUD, enabled with `?perf=1`.
 * Counts frames actually rendered per second: with request-render mode it must read 0 while idle.
 */
export function attachPerfHud(viewer: Cesium.Viewer): () => void {
  if (!new URLSearchParams(location.search).has('perf')) return () => {}
  viewer.scene.debugShowFramesPerSecond = true
  // Diagnostics only (?perf=1): lets automated checks inspect the camera and scene.
  ;(window as unknown as { __qolsViewer?: Cesium.Viewer }).__qolsViewer = viewer
  let frames = 0
  const el = document.createElement('div')
  el.style.cssText =
    'position:absolute;right:8px;bottom:8px;z-index:50;font:11px monospace;color:#0f0;' +
    'background:#000a;padding:4px 6px;border-radius:4px;pointer-events:none'
  viewer.container.appendChild(el)
  const off = viewer.scene.postRender.addEventListener(() => {
    frames++
  })
  const timer = setInterval(() => {
    el.textContent = `renders/s: ${frames}`
    frames = 0
  }, 1000)
  return () => {
    off()
    clearInterval(timer)
    el.remove()
    delete (window as unknown as { __qolsViewer?: Cesium.Viewer }).__qolsViewer
  }
}
