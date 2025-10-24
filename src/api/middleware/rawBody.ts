import type { Request, Response, NextFunction } from 'express';

export function rawBodyBuffer(req: Request, _res: Response, buf: Buffer, encoding: BufferEncoding) {
  (req as any).rawBody = buf ? buf.toString(encoding || 'utf8') : '';
}
