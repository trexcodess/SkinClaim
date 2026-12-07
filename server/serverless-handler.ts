import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Express } from 'express';
import { createApiExpressApp } from './create-api-app.ts';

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

export async function handleServerlessApi(
  req: IncomingMessage,
  res: ServerResponse,
  expectedPath: string,
): Promise<void> {
  const rawUrl = req.url || expectedPath;
  const queryIndex = rawUrl.indexOf('?');
  const querySuffix = queryIndex >= 0 ? rawUrl.slice(queryIndex) : '';
  req.url = `${expectedPath}${querySuffix}`;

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
