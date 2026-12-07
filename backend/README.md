# Demanda+ — Backend

API em Node.js, Express, TypeScript e PostgreSQL. O schema operacional da API fica em `backend/sql/schema.sql`; o DDL conceitual já existente em `database/schema.sql` foi mantido.

## Executar no Windows

Na raiz do projeto:

```powershell
docker compose -f backend/docker-compose.yml up -d
Copy-Item backend\.env.example backend\.env
npm ci --prefix backend
npm run backend:migrate
npm run backend:seed
npm run backend:dev
```

O seed é opcional. A API fica disponível em `http://localhost:3001`; verifique-a em `http://localhost:3001/api/health`. Para usar um PostgreSQL próprio, ajuste `DATABASE_URL` em `backend\.env`.

O proxy `/api` do Vite já está configurado para encaminhar chamadas ao backend durante o desenvolvimento. A interface atual ainda usa dados demonstrativos locais; as telas não foram conectadas a essas rotas.

## Endpoints

| Método | Rota | Uso |
|---|---|---|
| GET | `/api/health` | Verificação de disponibilidade |
| GET | `/api/dashboard` | KPIs, histórico de 8 semanas e padrões |
| GET | `/api/sales?dateFrom&dateTo&year&product&category&search&page&pageSize` | Vendas com filtros e paginação |
| GET | `/api/sales/summary` | Total de registros, período e última importação |
| GET | `/api/sales/filters` | Opções de anos, produtos e categorias |
| POST | `/api/imports` (multipart, campo `file`) | Analisa arquivo `.xlsx` ou `.csv` |
| PUT | `/api/imports/:id/mapping` | Confirma mapeamento das colunas e valida linhas |
| POST | `/api/imports/:id/confirm` | Grava os registros válidos sem substituir os existentes |
| POST | `/api/forecasts` | Gera e armazena uma previsão |
| GET | `/api/forecasts/latest` · `/api/forecasts/:id` | Consulta previsões |

O fluxo da importação é: `POST /imports` → `PUT /:id/mapping` → `POST /:id/confirm`.

## Previsão

Combina média recente, tendência linear amortecida e sazonalidade por dia da semana. Retorna totais, variação, estimativas diárias, histórico semanal e dias acima da capacidade informada.
