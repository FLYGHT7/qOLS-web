import pg from 'pg'

export function createPool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 5, connectionTimeoutMillis: 5_000 })
  pool.on('error', (error) => {
    console.error('Idle PostgreSQL connection interrupted', error.message)
  })
  return pool
}

export async function inTransaction<T>(pool: pg.Pool, work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  let releaseError: Error | undefined
  try {
    await client.query('BEGIN')
    const result = await work(client)
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      releaseError = rollbackError instanceof Error ? rollbackError : new Error('ROLLBACK failed')
    }
    throw error
  } finally {
    client.release(releaseError)
  }
}
