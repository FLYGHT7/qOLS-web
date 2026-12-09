import { describe, it, expect } from 'vitest'
import { diffLayers, type BuiltLayer } from './layerDiff'

type T = 'approach' | 'conical' | 'ofz'
const order: T[] = ['conical', 'approach', 'ofz']
const a = [1]
const c = [2]

function built(entries: Array<[T, number[], string]>): Map<T, BuiltLayer<number[]>> {
  return new Map(entries.map(([t, f, k]) => [t, { features: f, key: k }]))
}

describe('diffLayers', () => {
  it('builds every new layer in render order', () => {
    expect(diffLayers(new Map(), { approach: a, conical: c }, 'k', order)).toEqual({
      remove: [],
      create: ['conical', 'approach'],
    })
  })

  it('does nothing when the same arrays are passed again (e.g. a visibility change)', () => {
    const b = built([['approach', a, 'k'], ['conical', c, 'k']])
    expect(diffLayers(b, { approach: a, conical: c }, 'k', order)).toEqual({ remove: [], create: [] })
  })

  it('rebuilds only the recalculated layer', () => {
    const b = built([['approach', a, 'k'], ['conical', c, 'k']])
    expect(diffLayers(b, { approach: [1], conical: c }, 'k', order)).toEqual({
      remove: ['approach'],
      create: ['approach'],
    })
  })

  it('removes a layer whose results were cleared or emptied', () => {
    const b = built([['approach', a, 'k'], ['conical', c, 'k']])
    expect(diffLayers(b, { conical: c }, 'k', order)).toEqual({ remove: ['approach'], create: [] })
    expect(diffLayers(b, { approach: [], conical: c }, 'k', order)).toEqual({ remove: ['approach'], create: [] })
  })

  it('rebuilds everything when the build key changes (CRS or geoid offset)', () => {
    const b = built([['approach', a, 'k'], ['conical', c, 'k']])
    expect(diffLayers(b, { approach: a, conical: c }, 'k2', order)).toEqual({
      remove: ['approach', 'conical'],
      create: ['conical', 'approach'],
    })
  })
})
