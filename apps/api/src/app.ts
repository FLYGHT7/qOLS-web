import express from 'express'
import type pg from 'pg'
import rulesRouter from './routes/rules.ts'
import calculateRouter from './routes/calculate.ts'
import geoidRouter from './routes/geoid.ts'
import airportsRouter from './routes/airports.ts'
import { createProjectsRouter } from './routes/projects.ts'
import { createHealthRouter } from './routes/health.ts'
import { errorHandler } from './middleware/errorHandler.ts'

export interface AppDeps {
  pool: Pick<pg.Pool, 'query'>
  revision: string
}

export function createApp({ pool, revision }: AppDeps) {
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 'loopback')
  app.use(express.json({ limit: '5mb' }))
  app.use('/api/health', createHealthRouter(pool, revision))
  app.use('/api/rules', rulesRouter)
  app.use('/api/calculate', calculateRouter)
  app.use('/api/geoid', geoidRouter)
  app.use('/api/airports', airportsRouter)
  app.use('/api/projects', createProjectsRouter(pool))
  app.use(errorHandler)
  return app
}
