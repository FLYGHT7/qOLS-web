import { Router, type Request } from 'express'
import { createHash } from 'node:crypto'
import { z } from 'zod'
import type pg from 'pg'

const SURFACES = [
  'approach',
  'conical',
  'innerHorizontal',
  'innerHorizontalConical',
  'ofz',
  'outerHorizontal',
  'takeOff',
  'transitional',
] as const
const MAX_PROJECTS = 100
const Uuid = z.uuid()
const Token = z.string().regex(/^[A-Za-z0-9-]{32,128}$/)
const CreateBody = z.object({
  name: z.string().trim().min(1).max(120),
  wkid: z.number().int().positive(),
  classification: z.string().min(1).max(40),
  code: z.string().min(1).max(4),
  arpElevation: z.number(),
  runwayGeojson: z.unknown(),
})
const CalcBody = z.object({ params: z.unknown(), features: z.array(z.unknown()) })

const PROJECT_COLUMNS = 'id, name, wkid, classification, code, arp_elevation, runway_geojson, created_at, updated_at'

function ownerOf(req: Request): Buffer | null {
  const token = Token.safeParse(req.get('x-owner-token'))
  return token.success ? createHash('sha256').update(token.data).digest() : null
}

export function createProjectsRouter(pool: Pick<pg.Pool, 'query'>) {
  const router = Router()

  router.use((req, res, next) => {
    const owner = ownerOf(req)
    if (!owner) {
      res.status(401).json({ error: 'Missing or invalid X-Owner-Token' })
      return
    }
    res.locals.owner = owner
    next()
  })

  router.get('/', async (_req, res) => {
    const { rows } = await pool.query(
      `SELECT ${PROJECT_COLUMNS} FROM ols_projects WHERE owner_hash = $1 ORDER BY updated_at DESC`,
      [res.locals.owner],
    )
    res.json(rows)
  })

  router.post('/', async (req, res) => {
    const body = CreateBody.safeParse(req.body)
    if (!body.success) {
      res.status(400).json({ error: z.flattenError(body.error) })
      return
    }
    const {
      rows: [{ n }],
    } = await pool.query('SELECT count(*)::int AS n FROM ols_projects WHERE owner_hash = $1', [res.locals.owner])
    if (n >= MAX_PROJECTS) {
      res.status(409).json({ error: `Project limit (${MAX_PROJECTS}) reached` })
      return
    }
    const d = body.data
    const {
      rows: [row],
    } = await pool.query(
      `INSERT INTO ols_projects (owner_hash, name, wkid, classification, code, arp_elevation, runway_geojson)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${PROJECT_COLUMNS}`,
      [res.locals.owner, d.name, d.wkid, d.classification, d.code, d.arpElevation, JSON.stringify(d.runwayGeojson ?? null)],
    )
    res.status(201).json(row)
  })

  router.delete('/:id', async (req, res) => {
    if (!Uuid.safeParse(req.params.id).success) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    const { rowCount } = await pool.query('DELETE FROM ols_projects WHERE id = $1 AND owner_hash = $2', [
      req.params.id,
      res.locals.owner,
    ])
    if (!rowCount) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    res.status(204).end()
  })

  router.get('/:id/calculations', async (req, res) => {
    if (!Uuid.safeParse(req.params.id).success) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    const { rows } = await pool.query(
      `SELECT c.id, c.project_id, c.surface_type, c.params, c.features, c.created_at
         FROM ols_calculations c JOIN ols_projects p ON p.id = c.project_id
        WHERE p.id = $1 AND p.owner_hash = $2`,
      [req.params.id, res.locals.owner],
    )
    res.json(rows)
  })

  router.put('/:id/calculations/:surfaceType', async (req, res) => {
    const { id, surfaceType } = req.params
    if (!Uuid.safeParse(id).success || !(SURFACES as readonly string[]).includes(surfaceType)) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    const body = CalcBody.safeParse(req.body)
    if (!body.success) {
      res.status(400).json({ error: z.flattenError(body.error) })
      return
    }
    const { rows } = await pool.query(
      `INSERT INTO ols_calculations (project_id, surface_type, params, features)
       SELECT p.id, $3, $4, $5 FROM ols_projects p WHERE p.id = $1 AND p.owner_hash = $2
       ON CONFLICT (project_id, surface_type)
       DO UPDATE SET params = EXCLUDED.params, features = EXCLUDED.features, updated_at = now()
       RETURNING id`,
      [id, res.locals.owner, surfaceType, JSON.stringify(body.data.params ?? {}), JSON.stringify(body.data.features)],
    )
    if (!rows.length) {
      res.status(404).json({ error: 'Not found' })
      return
    }
    await pool.query('UPDATE ols_projects SET updated_at = now() WHERE id = $1', [id])
    res.json({ id: rows[0].id })
  })

  return router
}
