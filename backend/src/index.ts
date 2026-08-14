import express from 'express'
import cors from 'cors'
import rulesRouter from './routes/rules'
import calculateRouter from './routes/calculate'
import { errorHandler } from './middleware/errorHandler'

const app = express()
const PORT = process.env.PORT ?? 3001

app.use(cors({ origin: 'http://localhost:5173' }))
app.use(express.json())

app.use('/api/rules', rulesRouter)
app.use('/api/calculate', calculateRouter)

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use(errorHandler)

app.listen(PORT, () => {
  console.log(`[server] running on http://localhost:${PORT}`)
})
