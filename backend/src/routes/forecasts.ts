import { Router } from 'express'
import { z } from 'zod'
import { query } from '../db'
import { HttpError, wrap } from '../lib/http'
import { buildForecast } from '../services/forecast'

export const forecastsRouter = Router()

const body = z.object({
  scope: z.enum(['negocio', 'categoria', 'produto']).default('negocio'),
  target: z.string().optional(),                       // nome da categoria/produto quando scope != negocio
  periodDays: z.union([z.literal(7), z.literal(14), z.literal(30)]).default(7),
  compareWith: z.enum(['anterior', 'media']).default('anterior'),
  capacityPerDay: z.number().positive().optional(),
  employees: z.number().int().positive().optional(),
})

// POST /api/forecasts — gera (e guarda) uma previsão
forecastsRouter.post('/', wrap(async (req, res) => {
  const p = body.parse(req.body)
  if (p.scope !== 'negocio' && !p.target) throw new HttpError(400, 'Informe "target" (categoria ou produto)')

  const params: unknown[] = []
  let where = ''
  if (p.scope === 'categoria') { params.push(p.target); where = 'WHERE category = $1' }
  if (p.scope === 'produto') { params.push(p.target); where = 'WHERE product = $1' }
  const daily = await query<{ date: string; qty: number }>(
    `SELECT to_char(sale_date,'YYYY-MM-DD') AS date, SUM(quantity)::int AS qty FROM sales ${where} GROUP BY sale_date ORDER BY sale_date`, params)

  let f
  try { f = buildForecast(daily, p.periodDays, p.compareWith) } catch (e: any) { throw new HttpError(422, e.message) }

  const planning = p.capacityPerDay
    ? {
        capacityPerDay: p.capacityPerDay,
        employees: p.employees ?? null,
        daysOverCapacity: f.daily.filter(d => d.qty > p.capacityPerDay!).map(d => d.date),
      }
    : null

  const result = { ...f, periodDays: p.periodDays, scope: p.scope, target: p.target ?? null, compareWith: p.compareWith, planning }
  const [row] = await query<{ id: number; created_at: string }>(
    `INSERT INTO forecasts (params, result) VALUES ($1,$2) RETURNING id, created_at`, [JSON.stringify(p), JSON.stringify(result)])
  res.status(201).json({ id: row.id, createdAt: row.created_at, ...result })
}))

forecastsRouter.get('/latest', wrap(async (_req, res) => {
  const [row] = await query<any>(`SELECT id, created_at, result FROM forecasts ORDER BY id DESC LIMIT 1`)
  if (!row) throw new HttpError(404, 'Nenhuma previsão gerada ainda')
  res.json({ id: row.id, createdAt: row.created_at, ...row.result })
}))

forecastsRouter.get('/:id', wrap(async (req, res) => {
  const [row] = await query<any>(`SELECT id, created_at, result FROM forecasts WHERE id = $1`, [Number(req.params.id)])
  if (!row) throw new HttpError(404, 'Previsão não encontrada')
  res.json({ id: row.id, createdAt: row.created_at, ...row.result })
}))
