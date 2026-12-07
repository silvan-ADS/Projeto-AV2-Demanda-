import { NextFunction, Request, Response } from 'express'

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}
export const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next)

export function errorHandler(err: any, _req: Request, res: Response, _next: NextFunction) {
  if (err?.name === 'ZodError') return res.status(400).json({ error: 'Dados inválidos', details: err.issues })
  const status = err instanceof HttpError ? err.status : 500
  if (status === 500) console.error(err)
  res.status(status).json({ error: status === 500 ? 'Erro interno do servidor' : err.message })
}
