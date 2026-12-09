import type { ErrorRequestHandler } from 'express'

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = (err as { status?: number }).status ?? 500
  if (status >= 500) {
    console.error(err)
    res.status(status).json({ error: 'Internal server error' })
    return
  }
  const message = err instanceof Error ? err.message : 'Bad request'
  res.status(status).json({ error: message })
}
