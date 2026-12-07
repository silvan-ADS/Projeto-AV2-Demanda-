import fs from 'node:fs'
import path from 'node:path'
import ExcelJS from 'exceljs'
import { parse as parseCsv } from 'csv-parse/sync'
import { Target, parseDate, parseQuantity } from './columnMapper'

export type RawRow = Record<string, unknown>

export async function readSpreadsheet(filePath: string): Promise<{ columns: string[]; rows: RawRow[] }> {
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.csv') {
    const text = fs.readFileSync(filePath, 'utf8').replace(/^﻿/, '')
    const delimiter = (text.split('\n')[0].match(/;/g)?.length ?? 0) > (text.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ','
    const rows = parseCsv(text, { columns: true, skip_empty_lines: true, trim: true, delimiter }) as RawRow[]
    return { columns: rows.length ? Object.keys(rows[0]) : [], rows }
  }
  if (ext === '.xlsx') {
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.readFile(filePath)
    const ws = wb.worksheets[0]
    if (!ws) return { columns: [], rows: [] }
    const columns: string[] = []
    ws.getRow(1).eachCell((cell, i) => { columns[i - 1] = String(cell.value ?? `coluna_${i}`).trim() })
    const rows: RawRow[] = []
    ws.eachRow((row, n) => {
      if (n === 1) return
      const obj: RawRow = {}
      columns.forEach((c, i) => {
        let v = row.getCell(i + 1).value as any
        if (v && typeof v === 'object' && !(v instanceof Date)) v = v.result ?? v.text ?? null
        obj[c] = v
      })
      if (Object.values(obj).some(v => v != null && v !== '')) rows.push(obj)
    })
    return { columns, rows }
  }
  throw new Error('Formato não suportado. Envie um arquivo .xlsx ou .csv')
}

export interface CleanRow { sale_date: string; product: string; category: string; quantity: number }
export interface InvalidRow { line: number; reason: string }

export function validateRows(rows: RawRow[], mapping: Record<string, Target>) {
  const col = (t: Target) => Object.keys(mapping).find(k => mapping[k] === t)
  const dateCol = col('date'), prodCol = col('product'), catCol = col('category'), qtyCol = col('quantity')
  if (!dateCol || !qtyCol || (!prodCol && !catCol)) {
    throw new Error('Mapeamento incompleto: é preciso identificar data, quantidade e produto (ou categoria).')
  }
  const valid: CleanRow[] = []
  const invalid: InvalidRow[] = []
  rows.forEach((r, i) => {
    const date = parseDate(r[dateCol])
    const qty = parseQuantity(r[qtyCol])
    const product = String((prodCol ? r[prodCol] : r[catCol!]) ?? '').trim()
    if (!date) return invalid.push({ line: i + 2, reason: 'data não identificada' })
    if (qty === null) return invalid.push({ line: i + 2, reason: 'quantidade inválida' })
    if (!product) return invalid.push({ line: i + 2, reason: 'produto vazio' })
    valid.push({
      sale_date: date,
      product,
      category: String((catCol ? r[catCol] : '') ?? '').trim() || 'Sem categoria',
      quantity: qty,
    })
  })
  return { valid, invalid }
}
