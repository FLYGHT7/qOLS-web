import { beforeEach, describe, expect, it, vi } from 'vitest'
import { postCalculate } from '@/api/calculate'
import { useSurfaceStore } from './surfaceStore'

vi.mock('@/api/calculate', () => ({ postCalculate: vi.fn() }))
const post = vi.mocked(postCalculate)

const FEATURES = [{ label: 'x', geometry: [] }] as unknown as Awaited<ReturnType<typeof postCalculate>>

beforeEach(() => {
  useSurfaceStore.setState({ results: {}, visibility: {}, errors: {}, pending: {} })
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
