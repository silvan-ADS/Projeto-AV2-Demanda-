// Previsão de demanda: nível recente (média de 28 dias) + tendência linear amortecida
// + sazonalidade por dia da semana. Simples, explicável e sem dependências.

export interface DailyPoint { date: string; qty: number }

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10)
}
const dow = (iso: string) => new Date(iso + 'T00:00:00Z').getUTCDay()

/** Preenche dias sem venda com 0 entre o primeiro e o último dia. */
export function fillDays(points: DailyPoint[]): DailyPoint[] {
  if (!points.length) return []
  const map = new Map(points.map(p => [p.date, p.qty]))
  const out: DailyPoint[] = []
  for (let d = points[0].date; d <= points[points.length - 1].date; d = addDays(d, 1)) out.push({ date: d, qty: map.get(d) ?? 0 })
  return out
}

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)

export function buildForecast(daily: DailyPoint[], periodDays: number, compareWith: 'anterior' | 'media') {
  const series = fillDays(daily)
  if (series.length < 7) throw new Error('Histórico insuficiente: são necessários pelo menos 7 dias de dados.')

  const last = series[series.length - 1].date
  const recent = series.slice(-28)
  const level = sum(recent.map(p => p.qty)) / recent.length

  // regressão linear sobre os últimos 28 dias
  const n = recent.length
  const xs = recent.map((_, i) => i), ys = recent.map(p => p.qty)
  const mx = sum(xs) / n, my = sum(ys) / n
  const slope = sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / (sum(xs.map(x => (x - mx) ** 2)) || 1)

  // fator por dia da semana (últimas 8 semanas)
  const base = series.slice(-56)
  const overall = sum(base.map(p => p.qty)) / base.length || 1
  const factor = Array.from({ length: 7 }, (_, d) => {
    const v = base.filter(p => dow(p.date) === d).map(p => p.qty)
    return v.length ? sum(v) / v.length / overall : 1
  })

  const forecast: DailyPoint[] = []
  for (let k = 1; k <= periodDays; k++) {
    const date = addDays(last, k)
    const trend = slope * (n / 2 + 0.8 * k) // tendência amortecida
    forecast.push({ date, qty: Math.max(0, Math.round((level + trend) * factor[dow(date)])) })
  }
  const total = sum(forecast.map(p => p.qty))

  const prev = series.slice(-periodDays)
  const previousTotal = sum(prev.map(p => p.qty))
  const historicalAvgTotal = Math.round((sum(series.map(p => p.qty)) / series.length) * periodDays)
  const reference = compareWith === 'anterior' ? previousTotal : historicalAvgTotal
  const variationPct = reference > 0 ? Math.round(((total - reference) / reference) * 1000) / 10 : null

  // histórico semanal (últimas 4 semanas completas de 7 dias)
  const weekly = Array.from({ length: 4 }, (_, i) => {
    const slice = series.slice(series.length - 7 * (4 - i), series.length - 7 * (3 - i) || undefined)
    return { period: `Sem. ${i + 1}`, from: slice[0]?.date, to: slice[slice.length - 1]?.date, total: sum(slice.map(p => p.qty)) }
  }).filter(w => w.from)

  const peak = [...forecast].sort((a, b) => b.qty - a.qty)[0]
  return {
    startDate: forecast[0].date,
    endDate: forecast[forecast.length - 1].date,
    total,
    previousTotal,
    historicalAvgTotal,
    reference,
    variationPct,
    trend: slope > 0.05 ? 'alta' : slope < -0.05 ? 'queda' : 'estavel',
    daily: forecast,
    historyWeekly: weekly,
    peakDay: peak,
  }
}
