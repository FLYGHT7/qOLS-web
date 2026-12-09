import { Router } from 'express'
import type pg from 'pg'

export function createHealthRouter(pool: Pick<pg.Pool, 'query'>, revision: string) {
  const router = Router()
  router.get('/', async (_req, res) => {
    let db = 'ok'
    try {
      await pool.query('SELECT 1')
    } catch {
      db = 'error'
    }
    res.status(db === 'ok' ? 200 : 503).json({ status: db === 'ok' ? 'ok' : 'degraded', revision, db })
  })
  return router
}
