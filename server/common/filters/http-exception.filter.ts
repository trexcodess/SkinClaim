import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

export type HonestApiState =
  | 'ok'
  | 'rate_capped'
  | 'rate_limited'
  | 'merchant_not_found';

export interface TransformedExceptionPayload {
  statusCode: number;
  error: string;
  code: string;
  honestState?: Exclude<HonestApiState, 'ok'>;
  retryAfterSeconds?: number;
  message: string | string[];
  path: string;
  timestamp: string;
}

export function detectHonestStateFromText(
  raw: string,
  statusCode?: number,
): Exclude<HonestApiState, 'ok'> | undefined {
  const text = raw.toLowerCase();

  // Check explicit merchant-not-found phrases first; SimplyCodes includes
  // "This did not count against your daily cap." in merchant-not-found messages.
  if (
    text.includes('merchant_not_found') ||
    text.includes('merchant not found') ||
    text.includes('store not found') ||
    text.includes('unknown merchant') ||
    text.includes('has no verification record') ||
    text.includes('no verification record for') ||
    statusCode === HttpStatus.NOT_FOUND
  ) {
    return 'merchant_not_found';
  }

  const mentionsNonCapNotice =
    text.includes('did not count against your daily cap') ||
    text.includes('does not count against your daily cap');

  if (
    !mentionsNonCapNotice &&
    (text.includes('rate_capped') ||
      text.includes('rate capped') ||
      text.includes('quota_exceeded') ||
      text.includes('budget_deferred') ||
      text.includes('daily cap reached') ||
      text.includes('daily cap exceeded') ||
      text.includes('cap reached') ||
      text.includes('cap exceeded') ||
      text.includes('lookup cap reached'))
  ) {
    return 'rate_capped';
  }
  if (
    text.includes('rate_limited') ||
    text.includes('rate limited') ||
    text.includes('too many requests') ||
    statusCode === HttpStatus.TOO_MANY_REQUESTS
  ) {
    return 'rate_limited';
  }
  return undefined;
}

export function transformException(
  exception: unknown,
  path: string,
): TransformedExceptionPayload {
  let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
  let message: string | string[] = 'An unexpected server error occurred.';
  let code = 'INTERNAL_ERROR';
  let error = 'Internal Server Error';
  let honestState: Exclude<HonestApiState, 'ok'> | undefined;
  let retryAfterSeconds: number | undefined;

  if (exception instanceof HttpException) {
    statusCode = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
      const body = exceptionResponse as Record<string, unknown>;
      if (typeof body.message === 'string' || Array.isArray(body.message)) {
        message = body.message as string | string[];
      }
      if (typeof body.error === 'string') {
        error = body.error;
      }
      if (typeof body.code === 'string') {
        code = body.code;
      }
      if (
        body.honestState === 'rate_capped' ||
        body.honestState === 'rate_limited' ||
        body.honestState === 'merchant_not_found'
      ) {
        honestState = body.honestState;
      }
      if (typeof body.retryAfterSeconds === 'number') {
        retryAfterSeconds = body.retryAfterSeconds;
      }
    }

    const joined = Array.isArray(message) ? message.join(' ') : message;
    if (!honestState) {
      honestState = detectHonestStateFromText(`${code} ${joined}`, statusCode);
    }

    if (honestState === 'rate_capped') {
      code = 'RATE_CAPPED';
      error = 'Rate Cap Reached';
    } else if (honestState === 'rate_limited') {
      code = 'RATE_LIMITED';
      error = 'Rate Limited';
    } else if (honestState === 'merchant_not_found') {
      code = 'MERCHANT_NOT_FOUND';
      error = 'Merchant Not Found';
    } else if (statusCode === HttpStatus.BAD_REQUEST) {
      code = code === 'INTERNAL_ERROR' ? 'VALIDATION_ERROR' : code;
      error = 'Bad Request';
    } else if (
      statusCode === HttpStatus.BAD_GATEWAY ||
      statusCode === HttpStatus.SERVICE_UNAVAILABLE
    ) {
      code = code === 'INTERNAL_ERROR' ? 'UPSTREAM_MCP_ERROR' : code;
      error = statusCode === HttpStatus.SERVICE_UNAVAILABLE ? 'Service Unavailable' : 'Bad Gateway';
    }
  } else if (exception instanceof SyntaxError) {
    statusCode = HttpStatus.BAD_REQUEST;
    error = 'Bad Request';
    code = 'MALFORMED_PAYLOAD';
    message = 'Request payload could not be parsed.';
  }

  return {
    statusCode,
    error,
    code,
    ...(honestState ? { honestState } : {}),
    ...(typeof retryAfterSeconds === 'number' ? { retryAfterSeconds } : {}),
    message,
    path,
    timestamp: new Date().toISOString(),
  };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = request.originalUrl?.split('?')[0] || request.url;

    const payload = transformException(exception, path);

    if (!(exception instanceof HttpException) && exception instanceof Error) {
      this.logger.error(`Unhandled error on ${request.method} ${path}: ${exception.message}`);
    }

    response.status(payload.statusCode).json(payload);
  }
}
