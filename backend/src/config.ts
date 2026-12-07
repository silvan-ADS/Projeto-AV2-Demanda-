import 'dotenv/config'
import path from 'node:path'

export const config = {
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://demanda:demanda@localhost:5432/demanda',
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(','),
  uploadDir: path.resolve(process.env.UPLOAD_DIR ?? 'uploads'),
}
