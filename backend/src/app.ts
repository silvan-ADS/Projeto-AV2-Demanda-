import cors from 'cors'
import express from 'express'
import { config } from './config'
import { errorHandler } from './lib/http'
import { dashboardRouter } from './routes/dashboard'
import { forecastsRouter } from './routes/forecasts'
import { importsRouter } from './routes/imports'
import { salesRouter } from './routes/sales'

export const app = express()
app.use(cors({ origin: config.corsOrigin }))
app.use(express.json())

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.use('/api/dashboard', dashboardRouter)
app.use('/api/sales', salesRouter)
app.use('/api/imports', importsRouter)
app.use('/api/forecasts', forecastsRouter)
app.use(errorHandler)
