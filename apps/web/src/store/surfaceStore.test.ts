import { beforeEach, describe, expect, it, vi } from 'vitest'
import { postCalculate } from '@/api/calculate'
import { useSurfaceStore } from './surfaceStore'
import { layersOf, restoreLayers, packLayers } from '@/lib/layers'

vi.mock('@/api/calculate', () => ({ postCalculate: vi.fn() }))
const post = vi.mocked(postCalculate)

const FEATURES = [{ label: 'x', geometry: [] }] as unknown as Awaited<ReturnType<typeof postCalculate>>

beforeEach(() => {
  useSurfaceStore.setState({ results: {}, meta: {}, visibility: {}, errors: {}, pending: {}, addNext: false })
  post.mockReset()
})

describe('calculate', () => {
  it('stores the result and marks the surface pending only while it runs', async () => {
    post.mockResolvedValue(FEATURES)
    const run = useSurfaceStore.getState().calculate('approach', {})
    expect(useSurfaceStore.getState().pending.approach).toBe(true)
    await run
    expect(useSurfaceStore.getState().results.approach).toBe(FEATURES)
    expect(useSurfaceStore.getState().pending.approach).toBe(false)
  })

  it('exposes a failure to the UI and keeps the previous result', async () => {
    useSurfaceStore.setState({ results: { approach: FEATURES } })
    post.mockRejectedValue(new Error('bad width'))
    await useSurfaceStore.getState().calculate('approach', {})
    expect(useSurfaceStore.getState().errors.approach).toBe('bad width')
    expect(useSurfaceStore.getState().results.approach).toBe(FEATURES)
  })

  it('drops the old error on the next successful run', async () => {
    post.mockRejectedValueOnce(new Error('bad width')).mockResolvedValue(FEATURES)
    await useSurfaceStore.getState().calculate('approach', {})
    await useSurfaceStore.getState().calculate('approach', {})
    expect(useSurfaceStore.getState().errors.approach).toBeUndefined()
  })

  it('shows a surface again when it is recalculated while hidden', async () => {
    post.mockResolvedValue(FEATURES)
    useSurfaceStore.setState({ visibility: { approach: false } })
    await useSurfaceStore.getState().calculate('approach', {})
    expect(useSurfaceStore.getState().visibility.approach).toBe(true)
  })

  it('clearResults also clears errors', async () => {
    post.mockRejectedValue(new Error('bad width'))
    await useSurfaceStore.getState().calculate('approach', {})
    useSurfaceStore.getState().clearResults()
    expect(useSurfaceStore.getState().errors).toEqual({})
  })
})

describe('several results of one surface', () => {
  const other = [{ label: 'y', geometry: [] }] as unknown as Awaited<ReturnType<typeof postCalculate>>
  const state = () => useSurfaceStore.getState()

  it('recalculating updates the latest result; "add as new" keeps both', async () => {
    post.mockResolvedValueOnce(FEATURES).mockResolvedValueOnce(other).mockResolvedValue(FEATURES)
    await state().calculate('approach', { w: 1 })
    await state().calculate('approach', { w: 2 })
    expect(layersOf(state().results, 'approach')).toEqual(['approach'])

    state().requestNewLayer()
    await state().calculate('approach', { w: 3 })
    expect(layersOf(state().results, 'approach')).toEqual(['approach', 'approach#2'])
    expect(state().results.approach).toBe(other)
    expect(state().meta['approach#2']!.params).toEqual({ w: 3 })
    expect(state().addNext).toBe(false)
  })

  it('removes one result or the whole surface', async () => {
    post.mockResolvedValue(FEATURES)
    await state().calculate('approach', {})
    state().requestNewLayer()
    await state().calculate('approach', {})
    state().clearResults('approach')
    expect(layersOf(state().results, 'approach')).toEqual(['approach#2'])
    state().requestNewLayer()
    await state().calculate('approach', {})
    state().clearSurface('approach')
    expect(state().results).toEqual({})
    expect(state().meta).toEqual({})
  })

  it('survives saving: one stored row per surface type holds every result', () => {
    const results = { approach: FEATURES, 'approach#2': other }
    const meta = { approach: { note: 'a', params: { w: 1 } }, 'approach#2': { note: 'b', params: { w: 2 } } }
    const [row] = packLayers(results, meta)
    expect(row.surfaceType).toBe('approach')
    expect(row.features).toHaveLength(2)
    expect(restoreLayers('approach', row.params, row.features)).toEqual([
      { id: 'approach', features: FEATURES, note: 'a', params: { w: 1 } },
      { id: 'approach#2', features: other, note: 'b', params: { w: 2 } },
    ])
  })

  it('still loads projects saved with a single result', () => {
    expect(restoreLayers('conical', {}, FEATURES)).toEqual([{ id: 'conical', features: FEATURES, note: '', params: null }])
  })
})
