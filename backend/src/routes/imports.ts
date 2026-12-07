import { Router } from 'express'
import fs from 'node:fs'
import multer from 'multer'
import { z } from 'zod'
import { config } from '../config'
import { pool, query } from '../db'
import { HttpError, wrap } from '../lib/http'
import { guessMapping, Target } from '../services/columnMapper'
import { readSpreadsheet, validateRows } from '../services/importParser'

export const importsRouter = Router()

fs.mkdirSync(config.uploadDir, { recursive: true })
const upload = multer({
  dest: config.uploadDir,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) =>
    /\.(xlsx|csv)$/i.test(file.originalname) ? cb(null, true) : cb(new HttpError(400, 'Formato aceito: .xlsx ou .csv')),
})

const TARGETS = ['date', 'product', 'category', 'quantity', 'price', 'other', 'ignore'] as const

async function getImport(id: number) {
  const [imp] = await query<any>(`SELECT * FROM imports WHERE id = $1`, [id])
  if (!imp) throw new HttpError(404, 'Importação não encontrada')
  if (imp.status === 'done') throw new HttpError(409, 'Esta importação já foi concluída')
  return imp
}

// 1) POST /api/imports  (multipart, campo "file") — envia a planilha e recebe a análise
importsRouter.post('/', upload.single('file'), wrap(async (req, res) => {
  if (!req.file) throw new HttpError(400, 'Envie um arquivo no campo "file"')
  const ext = req.file.originalname.toLowerCase().endsWith('.csv') ? '.csv' : '.xlsx'
  const finalPath = req.file.path + ext
  fs.renameSync(req.file.path, finalPath)

  let parsed
  try { parsed = await readSpreadsheet(finalPath) } catch (e: any) { fs.unlinkSync(finalPath); throw new HttpError(400, e.message) }
  if (!parsed.rows.length) { fs.unlinkSync(finalPath); throw new HttpError(400, 'A planilha está vazia') }

  const mapping = guessMapping(parsed.columns, parsed.rows)
  const mapObj = Object.fromEntries(mapping.map(m => [m.source, m.target]))
  const [imp] = await query<{ id: number }>(
    `INSERT INTO imports (file_name, file_path, mapping) VALUES ($1,$2,$3) RETURNING id`,
    [req.file.originalname, finalPath, JSON.stringify(mapObj)])

  res.status(201).json({
    importId: imp.id,
    fileName: req.file.originalname,
    totalRows: parsed.rows.length,
    mapping,                                                                 // [{source,target,confidence}]
    uncertain: mapping.filter(m => m.confidence === 'baixa').map(m => m.source), // colunas que o usuário precisa confirmar
    preview: parsed.rows.slice(0, 5),
  })
}))

// 2) PUT /api/imports/:id/mapping — usuário confirma/corrige; devolve a validação
const mappingBody = z.object({ mapping: z.record(z.enum(TARGETS)) })
importsRouter.put('/:id/mapping', wrap(async (req, res) => {
  const imp = await getImport(Number(req.params.id))
  const { mapping } = mappingBody.parse(req.body)
  const { rows } = await readSpreadsheet(imp.file_path)
  let result
  try { result = validateRows(rows, mapping as Record<string, Target>) } catch (e: any) { throw new HttpError(422, e.message) }
  await query(`UPDATE imports SET mapping = $2 WHERE id = $1`, [imp.id, JSON.stringify(mapping)])
  res.json({
    totalRows: rows.length,
    validRows: result.valid.length,
    invalidRows: result.invalid.length,
    invalidSamples: result.invalid.slice(0, 20),
  })
}))

// 3) POST /api/imports/:id/confirm — grava só os registros válidos, de forma ADITIVA
importsRouter.post('/:id/confirm', wrap(async (req, res) => {
  const imp = await getImport(Number(req.params.id))
  const { rows } = await readSpreadsheet(imp.file_path)
  let result
  try { result = validateRows(rows, imp.mapping) } catch (e: any) { throw new HttpError(422, e.message) }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const CHUNK = 1000
    for (let i = 0; i < result.valid.length; i += CHUNK) {
      const part = result.valid.slice(i, i + CHUNK)
      await client.query(
        `INSERT INTO sales (sale_date, product, category, quantity, import_id)
         SELECT * FROM unnest($1::date[], $2::text[], $3::text[], $4::int[], $5::int[])`,
        [part.map(r => r.sale_date), part.map(r => r.product), part.map(r => r.category), part.map(r => r.quantity), part.map(() => imp.id)])
    }
    await client.query(`UPDATE imports SET status='done', rows_added=$2 WHERE id=$1`, [imp.id, result.valid.length])
    await client.query('COMMIT')
  } catch (e) { await client.query('ROLLBACK'); throw e } finally { client.release() }

  fs.promises.unlink(imp.file_path).catch(() => {})
  const [{ total }] = await query<{ total: string }>(`SELECT COUNT(*) AS total FROM sales`)
  res.json({ added: result.valid.length, skipped: result.invalid.length, totalRecords: Number(total) })
}))
