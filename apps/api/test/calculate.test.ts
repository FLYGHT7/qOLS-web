import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp } from '../src/app.ts'

const fakePool = { query: async () => ({ rows: [], rowCount: 0 }) } as never

describe('api (no database)', () => {
  let server: Server
  let base = ''

  before(async () => {
    server = createApp({ pool: fakePool, revision: 'test' }).listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  after(() => new Promise((resolve) => server.close(resolve)))

  const post = (body: unknown) =>
    fetch(`${base}/api/calculate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

  it('lists rule sets', async () => {
    const res = await fetch(`${base}/api/rules`)
    assert.equal(res.status, 200)
    assert.ok(((await res.json()) as { names: string[] }).names.includes('icao_annex14'))
  })

  it('returns 404 for an unknown rule set and 400 for a bad name', async () => {
    assert.equal((await fetch(`${base}/api/rules/nope`)).status, 404)
    assert.equal((await fetch(`${base}/api/rules/bad.name`)).status, 400)
  })

  it('finds an airport by code and by name without accents', async () => {
    const search = async (q: string) =>
      ((await (await fetch(`${base}/api/airports?q=${q}`)).json()) as { matches: { icao: string }[] }).matches
    assert.equal((await search('mhtg'))[0].icao, 'MHTG')
    assert.ok((await search('toncontin')).some((m) => m.icao === 'MHTG'))
    assert.equal((await fetch(`${base}/api/airports?q=a`)).status, 400)
  })

  it('returns an airport with its runway ends', async () => {
    const res = await fetch(`${base}/api/airports/MHTG`)
    const airport = (await res.json()) as { runways: { ends: { ident: string; lat: number }[] }[] }
    assert.deepEqual(airport.runways[0].ends.map((e) => e.ident), ['02', '20'])
    assert.equal((await fetch(`${base}/api/airports/ZZZZ`)).status, 404)
  })

  it('calculates a valid outer horizontal surface', async () => {
    const res = await post({ surface: 'outerHorizontal', params: { arpPoint: { x: 0, y: 0, z: 0 }, radiusM: 15000, heightM: 150 } })
    assert.equal(res.status, 200)
    assert.ok(((await res.json()) as { features: unknown[] }).features.length > 0)
  })

  it('rejects non-finite numbers', async () => {
    const res = await fetch(`${base}/api/calculate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"surface":"outerHorizontal","params":{"arpPoint":{"x":0,"y":0,"z":0},"radiusM":1e999,"heightM":150}}',
    })
    assert.equal(res.status, 400)
  })

  it('reports health with the revision', async () => {
    const res = await fetch(`${base}/api/health`)
    assert.equal(res.status, 200)
    assert.deepEqual(await res.json(), { status: 'ok', revision: 'test', db: 'ok' })
  })

  it('returns the EGM96 geoid undulation', async () => {
    // Reference value at (0°, 0°): N = 17.16 m.
    const origin = await fetch(`${base}/api/geoid?lat=0&lon=0`)
    assert.equal(origin.status, 200)
    assert.deepEqual(await origin.json(), { undulationM: 17.16 })

    const bogota = (await (await fetch(`${base}/api/geoid?lat=4.7016&lon=-74.1469`)).json()) as { undulationM: number }
    assert.ok(Number.isFinite(bogota.undulationM) && Math.abs(bogota.undulationM) < 100)
  })

  it('rejects out-of-range or missing geoid coordinates', async () => {
    assert.equal((await fetch(`${base}/api/geoid?lat=91&lon=0`)).status, 400)
    assert.equal((await fetch(`${base}/api/geoid?lat=0&lon=181`)).status, 400)
    assert.equal((await fetch(`${base}/api/geoid?lat=abc&lon=0`)).status, 400)
    assert.equal((await fetch(`${base}/api/geoid`)).status, 400)
  })
})
