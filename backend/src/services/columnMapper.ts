// Detecta, pelo nome da coluna e pelo conteúdo, o que cada coluna da planilha representa.

export type Target = 'date' | 'product' | 'category' | 'quantity' | 'price' | 'other' | 'ignore'
export type Confidence = 'alta' | 'media' | 'baixa'

export interface MappingGuess {
  source: string
  target: Target
  confidence: Confidence
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const NAME_HINTS: Record<'date' | 'product' | 'category' | 'quantity' | 'price', RegExp[]> = {
  date: [/\bdata\b/, /\bdt\b/, /\bdate\b/, /\bdia\b/],
  product: [/\bprod/, /\bitem\b/, /\bdesc/, /\bproduct\b/],
  category: [/\bcat/, /\bgrupo\b/, /\btipo\b/, /\bcategory\b/],
  quantity: [/\bqtd/, /\bquant/, /\bqty\b/, /\bunid/, /\bvendas?\b/, /\bvolume\b/],
  price: [/\bpreco\b/, /\bvalor\b/, /\bprice\b/, /\bpreço\b/, /\bvlr\b/, /\btotal\b/],
}

export function parseDate(v: unknown): string | null {
  if (v == null || v === '') return null
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null
    return v.toISOString().slice(0, 10)
  }
  if (typeof v === 'number') {
    // serial do Excel (dias desde 1899-12-30)
    if (v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 86400 * 1000)).toISOString().slice(0, 10)
    return null
  }
  const s = String(v).trim()
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return validDate(+m[1], +m[2], +m[3])
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/)
  if (m) return validDate(+m[3], +m[2], +m[1])
  return null
}

function validDate(y: number, mo: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, mo - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null
  return dt.toISOString().slice(0, 10)
}

export function parseQuantity(v: unknown): number | null {
  if (v == null || v === '') return null
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(/\./g, '').replace(',', '.'))
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n)
}

function sample(rows: Record<string, unknown>[], col: string, n = 50) {
  return rows.map(r => r[col]).filter(v => v != null && v !== '').slice(0, n)
}

export function guessMapping(columns: string[], rows: Record<string, unknown>[]): MappingGuess[] {
  const used = new Set<Target>()
  const guesses: MappingGuess[] = []

  const scored = columns.map(col => {
    const name = norm(col)
    const values = sample(rows, col)
    const dateRatio = values.length ? values.filter(v => parseDate(v) !== null).length / values.length : 0
    const numRatio = values.length ? values.filter(v => parseQuantity(v) !== null).length / values.length : 0
    const textRatio = values.length ? values.filter(v => typeof v === 'string' && isNaN(Number(v.replace(',', '.')))).length / values.length : 0
    const hit = (t: keyof typeof NAME_HINTS) => NAME_HINTS[t].some(re => re.test(name))
    return { col, name, dateRatio, numRatio, textRatio, hit }
  })

  const pick = (target: Target, fn: (s: (typeof scored)[number]) => { score: number; conf: Confidence } | null) => {
    let best: { col: string; score: number; conf: Confidence } | null = null
    for (const s of scored) {
      if (guesses.find(g => g.source === s.col)) continue
      const r = fn(s)
      if (r && (!best || r.score > best.score)) best = { col: s.col, ...r }
    }
    if (best) { guesses.push({ source: best.col, target, confidence: best.conf }); used.add(target) }
  }

  pick('date', s =>
    s.dateRatio >= 0.8 ? { score: 2 + (s.hit('date') ? 1 : 0), conf: s.hit('date') ? 'alta' : 'media' } : null)
  pick('quantity', s => {
    if (s.hit('price') && !s.hit('quantity')) return null
    if (s.numRatio < 0.8 || s.dateRatio >= 0.8) return null
    return s.hit('quantity') ? { score: 3, conf: 'alta' } : { score: 1, conf: 'baixa' }
  })
  pick('product', s =>
    s.hit('product') && s.textRatio >= 0.5 ? { score: 3, conf: 'alta' } : s.textRatio >= 0.8 && !s.hit('category') ? { score: 1, conf: 'media' } : null)
  pick('category', s => (s.hit('category') && s.textRatio >= 0.5 ? { score: 3, conf: 'alta' } : null))
  pick('price', s => (s.hit('price') && s.numRatio >= 0.8 ? { score: 2, conf: 'media' } : null))

  for (const c of columns) {
    if (!guesses.find(g => g.source === c)) guesses.push({ source: c, target: 'ignore', confidence: 'baixa' })
  }
  return columns.map(c => guesses.find(g => g.source === c)!)
}
