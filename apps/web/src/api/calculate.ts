import type { SurfaceFeature, SurfaceRequest } from '@ols/geometry'
import type { CalcRequestMessage, CalcResponseMessage } from '@/workers/geometry.worker'

// Surfaces are computed in the browser, in a Web Worker, with the same @ols/geometry
// dispatcher the API uses: no network round trip and no main-thread jank.
// The name `postCalculate` is kept so the surface forms did not have to change.

type Pending = { resolve: (f: SurfaceFeature[]) => void; reject: (e: Error) => void }

let worker: Worker | null = null
let seq = 0
const pending = new Map<number, Pending>()

function getWorker(): Worker {
  if (worker) return worker
  worker = new Worker(new URL('../workers/geometry.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (e: MessageEvent<CalcResponseMessage>) => {
    const p = pending.get(e.data.id)
    if (!p) return
    pending.delete(e.data.id)
    if ('error' in e.data) p.reject(new Error(e.data.error))
    else p.resolve(e.data.features)
  }
  worker.onerror = (e) => {
    // The worker itself failed (e.g. its module did not load): fail every waiting request.
    const err = new Error(`Geometry worker failed: ${e.message}`)
    for (const p of pending.values()) p.reject(err)
    pending.clear()
    worker?.terminate()
    worker = null
  }
  return worker
}

export function postCalculate(surface: string, params: unknown): Promise<SurfaceFeature[]> {
  performance.mark('calc:start')
  return new Promise((resolve, reject) => {
    const id = ++seq
    pending.set(id, {
      resolve: (features) => {
        performance.mark('calc:end')
        performance.measure('calc', 'calc:start', 'calc:end')
        resolve(features)
      },
      reject,
    })
    const message: CalcRequestMessage = { id, request: { surface, params } as SurfaceRequest }
    getWorker().postMessage(message)
  })
}
