import { after, before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp } from '../src/app.ts'
import { createPool } from '../src/db/pool.ts'

const url = process.env.DATABASE_URL
const tokenA = randomUUID() + randomUUID()
const tokenB = randomUUID() + randomUUID()
const projectBody = { name: 'Test', wkid: 32618, classification: 'NI', code: '2', arpElevation: 100, runwayGeojson: { type: 'FeatureCollection', features: [] } }

describe('projects', { skip: !url }, () => {
  const pool = createPool(url ?? 'postgres://unused')
  let server: Server
  let base = ''

  before(async () => {
    server = createApp({ pool, revision: 'test' }).listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })
  after(async () => {
    await pool.query('DELETE FROM ols_projects WHERE owner_hash IN (sha256($1::bytea), sha256($2::bytea))', [tokenA, tokenB])
    await new Promise((resolve) => server.close(resolve))
    await pool.end()
  })

  const call = (path: string, token: string | null, init: RequestInit = {}) =>
    fetch(`${base}/api/projects${path}`, {
      ...init,
      headers: { 'content-type': 'application/json', ...(token ? { 'x-owner-token': token } : {}) },
    })

  it('requires an owner token', async () => {
    assert.equal((await call('', null)).status, 401)
  })

  it('isolates projects and calculations per owner', async () => {
    const created = await call('', tokenA, { method: 'POST', body: JSON.stringify(projectBody) })
    assert.equal(created.status, 201)
    const { id } = (await created.json()) as { id: string }

    const listA = (await (await call('', tokenA)).json()) as { id: string }[]
    assert.ok(listA.some((p) => p.id === id))
    const listB = (await (await call('', tokenB)).json()) as { id: string }[]
    assert.ok(!listB.some((p) => p.id === id))

    const put = () => call(`/${id}/calculations/approach`, tokenA, { method: 'PUT', body: JSON.stringify({ params: {}, features: [{ label: 'x', geometry: [] }] }) })
    assert.equal((await put()).status, 200)
    assert.equal((await put()).status, 200)
    assert.equal(((await (await call(`/${id}/calculations`, tokenA)).json()) as unknown[]).length, 1)

    const putB = await call(`/${id}/calculations/approach`, tokenB, { method: 'PUT', body: JSON.stringify({ params: {}, features: [] }) })
    assert.equal(putB.status, 404)
    assert.equal((await call(`/${id}`, tokenB, { method: 'DELETE' })).status, 404)
    assert.equal(((await (await call(`/${id}/calculations`, tokenB)).json()) as unknown[]).length, 0)

    assert.equal((await call(`/${id}`, tokenA, { method: 'DELETE' })).status, 204)
  })

  it('rejects invalid ids and surface types', async () => {
    assert.equal((await call('/not-a-uuid', tokenA, { method: 'DELETE' })).status, 404)
    const created = await call('', tokenA, { method: 'POST', body: JSON.stringify(projectBody) })
    const { id } = (await created.json()) as { id: string }
    const bad = await call(`/${id}/calculations/bogus`, tokenA, { method: 'PUT', body: JSON.stringify({ params: {}, features: [] }) })
    assert.equal(bad.status, 404)
    await call(`/${id}`, tokenA, { method: 'DELETE' })
  })

  it('validates the body', async () => {
    const res = await call('', tokenA, { method: 'POST', body: JSON.stringify({ name: '' }) })
    assert.equal(res.status, 400)
  })
})
