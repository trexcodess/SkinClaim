import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApiExpressApp } from '../server/create-api-app.ts';

let cachedExpressPromise: Promise<Express> | null = null;

function getExpressApp(): Promise<Express> {
  if (!cachedExpressPromise) {
    cachedExpressPromise = createApiExpressApp()
      .then((ctx) => ctx.expressApp)
      .catch((err) => {
        cachedExpressPromise = null;
        throw err;
      });
  }
  return cachedExpressPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const expressApp = await getExpressApp();

  await new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      res.off('finish', onDone);
      res.off('close', onDone);
      res.off('error', onErr);
    };
    const onDone = () => {
      cleanup();
      resolve();
    };
    const onErr = (err: Error) => {
      cleanup();
      reject(err);
    };

    res.once('finish', onDone);
    res.once('close', onDone);
    res.once('error', onErr);

    expressApp(req as Parameters<Express>[0], res as Parameters<Express>[1]);
  });
}
