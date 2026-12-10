import { useEffect } from 'react'
import { useLayerStore } from '@/store/layerStore'
import { projectedToWGS84 } from '@/map/projection'
import { API_BASE } from '@/lib/apiBase'

/**
 * Keeps `geoidN` (EGM96 undulation at the runway threshold) in sync with the active runway.
 * One value per runway is enough: N varies by well under 1 m across an aerodrome.
 */
export function useGeoidSync(): void {
  const threshold = useLayerStore((s) => s.runwayInput?.threshold)
  const wkid = useLayerStore((s) => s.spatialReferenceWkid)
  const setGeoidN = useLayerStore((s) => s.setGeoidN)
  const x = threshold?.x
  const y = threshold?.y

  useEffect(() => {
    if (x === undefined || y === undefined) return
    let lng: number, lat: number
    try {
      ;[lng, lat] = projectedToWGS84(x, y, wkid)
    } catch {
      return // unsupported CRS: keep the previous value
    }
    const ctrl = new AbortController()
    fetch(`${API_BASE}/api/geoid?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((d: { undulationM: number }) => setGeoidN(d.undulationM))
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return
        console.warn('Geoid undulation unavailable; surfaces use N = 0 (heights may be off by tens of metres):', err)
        useLayerStore.setState({ geoidN: 0 }) // not ready: no elevations are measured from it
      })
    return () => ctrl.abort()
  }, [x, y, wkid, setGeoidN])
}
