import { describe, expect, it } from 'vitest'
import { levelLabels } from '../src/levelLabels.ts'

const p = (x: number, y: number, z: number) => ({ x, y, z })
// Two approach sections sharing the edge at y = 3000.
const first = { label: 'Approach First Section', geometry: [[p(-140, 0, 100), p(140, 0, 100), p(590, 3000, 160), p(-590, 3000, 160)]] }
const second = { label: 'Approach Second Section', geometry: [[p(-590, 3000, 160), p(590, 3000, 160), p(1130, 6600, 250), p(-1130, 6600, 250)]] }

describe('levelLabels', () => {
  it('labels each level edge once, at its middle, and skips sloped sides', () => {
    expect(levelLabels([first, second])).toEqual([p(0, 0, 100), p(0, 3000, 160), p(0, 6600, 250)])
  })

  it('writes one height for a flat surface', () => {
    const flat = { label: 'Inner Horizontal', geometry: [[p(0, 0, 45), p(500, 0, 45), p(500, 100, 45), p(0, 100, 45)]] }
    expect(levelLabels([flat])).toEqual([p(250, 0, 45)])
  })

  it('ignores the strip along the runway', () => {
    expect(levelLabels([{ ...first, label: 'Runway Inner Strip' }])).toEqual([])
  })
})
