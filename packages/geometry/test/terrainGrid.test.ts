import { describe, expect, it } from 'vitest'
import { surfaceGrid } from '../src/terrainGrid.ts'
import type { SurfaceFeature } from '../src/types.ts'

const feature = (label: string, ring: [number, number, number][]): SurfaceFeature => ({
  label,
  geometry: [ring.map(([x, y, z]) => ({ x, y, z }))],
})
// A 1000 x 1000 m plane rising northwards from 100 m to 150 m.
const slope = feature('Approach Section 1', [[0, 0, 100], [1000, 0, 100], [1000, 1000, 150], [0, 1000, 150]])

describe('surfaceGrid', () => {
  it('samples the inside of a sloping surface with its height at each point', () => {
    const { cells, spacingM } = surfaceGrid([slope], { maxCells: 100 })
    expect(spacingM).toBe(100)
    expect(cells).toHaveLength(100)
    for (const c of cells) {
      expect(c.x).toBeGreaterThan(0)
      expect(c.x).toBeLessThan(1000)
      expect(c.z).toBeCloseTo(100 + c.y * 0.05, 6)
    }
  })

  it('keeps the lowest surface where two overlap', () => {
    const roof = feature('Roof', [[0, 0, 500], [1000, 0, 500], [1000, 1000, 500], [0, 1000, 500]])
    const { cells } = surfaceGrid([roof, slope], { maxCells: 200 })
    expect(cells).toHaveLength(100)
    expect(Math.max(...cells.map((c) => c.z))).toBeLessThan(151)
  })

  it('ignores the runway strip, which is the ground itself', () => {
    const strip = feature('Runway Inner Strip', [[0, 0, 0], [100, 0, 0], [100, 100, 0]])
    expect(surfaceGrid([strip], {}).cells).toHaveLength(0)
  })

  it('handles a concave outline', () => {
    const l = feature('L', [[0, 0, 5], [300, 0, 5], [300, 100, 5], [100, 100, 5], [100, 300, 5], [0, 300, 5]])
    const { cells, spacingM } = surfaceGrid([l], { maxCells: 1000, minSpacingM: 50 })
    expect(spacingM).toBe(50)
    expect(cells.length * 50 * 50).toBe(50_000)
    expect(cells.some((c) => c.x > 100 && c.y > 100)).toBe(false)
  })

  it('computes the real slope of a conical surface, which is drawn as a flat disc', () => {
    // Axis from (0,0) to (0,1000); inner radius 2000, outer 4000, top 200, 5 %: inner edge at 100.
    const disc = feature('Conical Surface', [[-4000, -4000, 200], [4000, -4000, 200], [4000, 5000, 200], [-4000, 5000, 200]])
    const { cells } = surfaceGrid([disc], {
      conical: { axis: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 1000, z: 0 }], innerRadiusM: 2000, radiusM: 4000, topM: 200, slopePct: 5 },
    })
    expect(cells.length).toBeGreaterThan(100)
    for (const c of cells) {
      const d = Math.hypot(c.x, c.y - Math.max(0, Math.min(1000, c.y)))
      expect(d).toBeGreaterThanOrEqual(2000)
      expect(d).toBeLessThanOrEqual(4000)
      expect(c.z).toBeCloseTo(100 + (d - 2000) * 0.05, 6)
    }
  })
})
