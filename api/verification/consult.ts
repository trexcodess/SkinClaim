import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleServerlessApi } from '../../server/serverless-handler.ts';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await handleServerlessApi(req, res, '/api/verification/consult');
}
