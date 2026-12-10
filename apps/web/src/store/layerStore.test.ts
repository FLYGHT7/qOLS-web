import { beforeEach, describe, expect, it } from 'vitest'
import { useLayerStore } from './layerStore'
import { missingElevations } from '@/lib/elevations'

const runway = {
  centerlineStart: { x: 0, y: 0, z: 0 },
  centerlineEnd: { x: 0, y: 1000, z: 0 },
  threshold: { x: 0, y: 0, z: NaN },
  runwayEndElevation: NaN,
  arpElevation: NaN,
  direction: 0 as const,
}

describe('runway elevations', () => {
  beforeEach(() => useLayerStore.setState({ runwayInput: runway }))

  it('are reported missing until typed', () => {
    expect(missingElevations(runway, ['start', 'end', 'arp'])).toEqual(['Z0 (start)', 'ZE (end)', 'ARPH'])
  })

  it('are shared through the store', () => {
    useLayerStore.getState().setElevations({ start: 983, arp: 0 })
    const r = useLayerStore.getState().runwayInput!
    expect(r.threshold).toEqual({ x: 0, y: 0, z: 983 })
    expect(r.arpElevation).toBe(0) // sea level is a valid elevation
    expect(missingElevations(r, ['start', 'end', 'arp'])).toEqual(['ZE (end)'])
  })
})

describe('elevations measured at the drawn runway and threshold', () => {
  const samples = { line: [1000, 1010, 990], threshold: 1000 }
  const z = () => {
    const r = useLayerStore.getState().runwayInput!
    return [r.threshold.z, r.runwayEndElevation, r.arpElevation]
  }
  beforeEach(() => {
    useLayerStore.setState({ runwayInput: null, terrainSamples: null, geoidReady: false, geoidN: 0 })
    useLayerStore.getState().setRunwayInput(runway)
  })

  it('wait for both the terrain and the geoid, so the zero is right', () => {
    useLayerStore.getState().setTerrainSamples(samples)
    expect(z()).toEqual([NaN, NaN, NaN])
    useLayerStore.getState().setGeoidN(-3)
    expect(z()).toEqual([1003, 993, 1013])
  })

  it('never overwrite what the user typed or the file brought', () => {
    useLayerStore.getState().setElevations({ start: 1017.1 })
    useLayerStore.getState().setGeoidN(0)
    useLayerStore.getState().setTerrainSamples(samples)
    expect(z()).toEqual([1017.1, 990, 1010])
  })

  it('are forgotten when the points move', () => {
    useLayerStore.getState().setGeoidN(0)
    useLayerStore.getState().setTerrainSamples(samples)
    useLayerStore.getState().setRunwayInput({ ...runway, threshold: { x: 0, y: 200, z: NaN } })
    expect(useLayerStore.getState().terrainSamples).toBeNull()
    expect(useLayerStore.getState().geoidReady).toBe(false)
  })
})

describe('reloading the same runway without elevations', () => {
  it('fills them again from the terrain already measured', () => {
    useLayerStore.setState({ runwayInput: null, terrainSamples: null, geoidReady: false })
    const { setRunwayInput, setGeoidN, setTerrainSamples } = useLayerStore.getState()
    setRunwayInput(runway)
    setGeoidN(0)
    setTerrainSamples({ line: [1000, 990], threshold: 1000 })
    setRunwayInput(runway)
    expect(useLayerStore.getState().runwayInput!.threshold.z).toBe(1000)
  })
})
