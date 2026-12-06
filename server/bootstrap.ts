import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { Logger } from '@nestjs/common';
import { createApiExpressApp } from './create-api-app.ts';

export async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const isProd = process.env.NODE_ENV === 'production';
  const rootDir = process.cwd();

  const { app } = await createApiExpressApp(async (expressApp: Express) => {
    if (!isProd) {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });

      expressApp.use((req: Request, res: Response, next: NextFunction) => {
        if (req.originalUrl.startsWith('/api')) {
          return next();
        }
        return vite.middlewares(req, res, next);
      });

      expressApp.use(async (req: Request, res: Response, next: NextFunction) => {
        if (req.method !== 'GET' || req.originalUrl.startsWith('/api')) {
          return next();
        }
        try {
          const indexPath = path.resolve(rootDir, 'index.html');
          const template = fs.readFileSync(indexPath, 'utf-8');
          const html = await vite.transformIndexHtml(req.originalUrl, template);
          res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
        } catch (err) {
          next(err);
        }
      });
    } else {
      const distDir = path.resolve(rootDir, 'dist');
      const staticMiddleware = express.static(distDir, { index: false });

      expressApp.use((req: Request, res: Response, next: NextFunction) => {
        if (req.originalUrl.startsWith('/api')) {
          return next();
        }
        return staticMiddleware(req, res, next);
      });

      expressApp.use((req: Request, res: Response, next: NextFunction) => {
        if (req.method !== 'GET' || req.originalUrl.startsWith('/api')) {
          return next();
        }
        const indexFile = path.join(distDir, 'index.html');
        if (fs.existsSync(indexFile)) {
          res.sendFile(indexFile);
        } else {
          next();
        }
      });
    }
  });

  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '0.0.0.0');
  logger.log(
    `SkinClaim & Code running on http://0.0.0.0:${port} (${isProd ? 'production' : 'development'})`,
  );
}
