import { Router } from 'express'
import { z } from 'zod'
import { query } from '../db'
import { wrap } from '../lib/http'

export const salesRouter = Router()

const listQuery = z.object({
  dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  year: z.coerce.number().int().optional(),
  product: z.string().optional(),
  category: z.string().optional(),
  search: z.string().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
})

// GET /api/sales — tabela "Dados de vendas" com filtros e paginação
salesRouter.get('/', wrap(async (req, res) => {
  const q = listQuery.parse(req.query)
  const where: string[] = []
  const params: unknown[] = []
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace('?', `$${params.length}`)) }
  if (q.dateFrom) add('sale_date >= ?', q.dateFrom)
  if (q.dateTo) add('sale_date <= ?', q.dateTo)
  if (q.year) add('EXTRACT(YEAR FROM sale_date) = ?', q.year)
  if (q.product && q.product !== 'todos') add('product = ?', q.product)
  if (q.category && q.category !== 'todos') add('category = ?', q.category)
  if (q.search) add('product ILIKE ?', `%${q.search}%`)
  const w = where.length ? `WHERE ${where.join(' AND ')}` : ''

  const [{ total }] = await query<{ total: string }>(`SELECT COUNT(*) AS total FROM sales ${w}`, params)
  const items = await query(
    `SELECT id, to_char(sale_date,'YYYY-MM-DD') AS "dateISO", to_char(sale_date,'DD/MM/YYYY') AS date,
            EXTRACT(YEAR FROM sale_date)::int AS year, product, category, quantity
       FROM sales ${w} ORDER BY sale_date DESC, id DESC
      LIMIT ${q.pageSize} OFFSET ${(q.page - 1) * q.pageSize}`, params)
  const t = Number(total)
  res.json({ items, total: t, page: q.page, pageSize: q.pageSize, totalPages: Math.max(1, Math.ceil(t / q.pageSize)) })
}))

// GET /api/sales/summary — os 3 KPIs do topo da tela
salesRouter.get('/summary', wrap(async (_req, res) => {
  const [r] = await query(
    `SELECT COUNT(*)::int AS "totalRecords",
            to_char(MIN(sale_date),'DD/MM/YYYY') AS "periodStart",
            to_char(MAX(sale_date),'DD/MM/YYYY') AS "periodEnd",
            (SELECT to_char(MAX(created_at) AT TIME ZONE 'America/Fortaleza','DD/MM/YYYY') FROM imports WHERE status='done') AS "lastImport"
       FROM sales`)
  res.json(r)
}))

// GET /api/sales/filters — opções dos selects (anos, produtos, categorias)
salesRouter.get('/filters', wrap(async (_req, res) => {
  const [years, products, categories] = await Promise.all([
    query<{ v: number }>(`SELECT DISTINCT EXTRACT(YEAR FROM sale_date)::int AS v FROM sales ORDER BY v`),
    query<{ v: string }>(`SELECT DISTINCT product AS v FROM sales ORDER BY v`),
    query<{ v: string }>(`SELECT DISTINCT category AS v FROM sales ORDER BY v`),
  ])
  res.json({ years: years.map(r => r.v), products: products.map(r => r.v), categories: categories.map(r => r.v) })
}))
