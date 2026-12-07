// Gera ~10 semanas de vendas fictícias (com sazonalidade e tendência) para testar o app.
import { pool } from './db'

const PRODUCTS: [string, string, number][] = [
  ['X-Burger', 'Lanches', 55], ['X-Salada', 'Lanches', 20], ['Hambúrguer de frango', 'Lanches', 28],
  ['Refrigerante', 'Bebidas', 35], ['Suco natural', 'Bebidas', 16], ['Café', 'Bebidas', 30],
  ['Batata frita', 'Acompanhamentos', 30], ['Onion rings', 'Acompanhamentos', 12], ['Sorvete', 'Sobremesas', 14],
]
const DOW = [1.05, 0.8, 0.85, 0.9, 1.0, 1.35, 1.4]

async function main() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM sales')
  if (rows[0].n > 0) { console.log('Tabela sales já tem dados; seed ignorado.'); return pool.end() }
  const end = new Date('2026-09-28T00:00:00Z')
  const sd: string[] = [], pr: string[] = [], ct: string[] = [], q: number[] = []
  for (let i = 0; i < 70; i++) {
    const d = new Date(end); d.setUTCDate(end.getUTCDate() - (69 - i))
    const growth = 1 + i * 0.004
    for (const [p, c, base] of PRODUCTS) {
      sd.push(d.toISOString().slice(0, 10)); pr.push(p); ct.push(c)
      q.push(Math.max(1, Math.round(base * DOW[d.getUTCDay()] * growth * (0.9 + Math.random() * 0.2) / 3)))
    }
  }
  await pool.query(
    `INSERT INTO sales (sale_date, product, category, quantity) SELECT * FROM unnest($1::date[],$2::text[],$3::text[],$4::int[])`, [sd, pr, ct, q])
  console.log(`Seed: ${q.length} registros inseridos.`)
  await pool.end()
}
main().catch(e => { console.error(e); process.exit(1) })
