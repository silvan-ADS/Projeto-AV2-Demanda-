import { Router } from 'express'
import { query } from '../db'
import { wrap } from '../lib/http'

export const dashboardRouter = Router()

const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

// GET /api/dashboard — KPIs, histórico semanal (8 semanas) e padrões identificados
dashboardRouter.get('/', wrap(async (_req, res) => {
  const [range] = await query<{ last: string | null }>(`SELECT to_char(MAX(sale_date),'YYYY-MM-DD') AS last FROM sales`)
  if (!range.last) return res.json({ empty: true, kpis: null, history: [], patterns: [] })

  // semanas relativas ao último dia com dados (Semana 8 = últimos 7 dias)
  const history = await query<{ period: string; vendas: number }>(
    `WITH last AS (SELECT MAX(sale_date) AS d FROM sales),
          w AS (SELECT (last.d - sale_date) / 7 AS idx, quantity FROM sales, last WHERE sale_date > last.d - 56)
     SELECT 'Semana ' || (8 - idx) AS period, SUM(quantity)::int AS vendas FROM w GROUP BY idx ORDER BY idx DESC`)

  const [lastForecast] = await query<any>(`SELECT result, created_at FROM forecasts ORDER BY id DESC LIMIT 1`)
  const [upd] = await query<{ d: string }>(`SELECT to_char(MAX(created_at) AT TIME ZONE 'America/Fortaleza','DD/MM/YYYY') AS d FROM imports WHERE status='done'`)
  const recent = history.length ? history[history.length - 1].vendas : 0

  // padrões: dias da semana com maior volume e tendência
  const byDow = await query<{ dow: number; total: number }>(
    `SELECT EXTRACT(DOW FROM sale_date)::int AS dow, SUM(quantity)::int AS total FROM sales GROUP BY 1 ORDER BY total DESC`)
  const patterns: { label: string; text: string }[] = []
  if (byDow.length >= 2) {
    patterns.push({
      label: 'Dias com maior volume',
      text: `${WEEKDAYS[byDow[0].dow]} e ${WEEKDAYS[byDow[1].dow]} concentram o maior número de vendas da semana.`,
    })
  }
  if (history.length >= 4) {
    const a = history.slice(-4).map(h => h.vendas)
    const trend = a[a.length - 1] > a[0] ? 'crescimento' : a[a.length - 1] < a[0] ? 'queda' : 'estabilidade'
    patterns.push({ label: 'Tendência recente', text: `A demanda apresentou ${trend} nas últimas semanas.` })
  }
  const [topProd] = await query<{ product: string; pct: number }>(
    `SELECT product, ROUND(100.0 * SUM(quantity) / (SELECT SUM(quantity) FROM sales), 1)::float AS pct FROM sales GROUP BY product ORDER BY SUM(quantity) DESC LIMIT 1`)
  if (topProd) patterns.push({ label: 'Padrões de demanda', text: `${topProd.product} representa ${topProd.pct}% das vendas do histórico.` })

  res.json({
    empty: false,
    kpis: {
      recentDemand: { value: recent, label: 'Últimos 7 dias' },
      lastForecast: lastForecast
        ? { value: lastForecast.result.total, variationPct: lastForecast.result.variationPct, periodDays: lastForecast.result.periodDays, createdAt: lastForecast.created_at }
        : null,
      lastUpdate: { value: upd?.d ?? null, lastSaleDate: range.last },
    },
    history,
    patterns,
  })
}))
