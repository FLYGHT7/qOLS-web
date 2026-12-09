import { readFileSync } from 'node:fs'
import { createApp } from './app.ts'
import { createPool } from './db/pool.ts'

const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required')

let revision = process.env.QOLS_REVISION ?? 'dev'
try {
  revision = readFileSync(new URL('../../../REVISION', import.meta.url), 'utf8').trim()
} catch {
  /* dev: no REVISION file */
}

const host = process.env.HOST ?? '127.0.0.1'
const port = Number(process.env.PORT ?? 3001)
createApp({ pool: createPool(url), revision }).listen(port, host, () => {
  console.log(`[api] http://${host}:${port} revision=${revision}`)
})
