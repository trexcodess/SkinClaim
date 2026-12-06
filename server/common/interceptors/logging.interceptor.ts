import {
  Injectable,
  Inject,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import type { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import type { Request, Response } from 'express';
import { ApiLoggerService } from '../logger/api-logger.module.ts';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  constructor(
    @Inject(ApiLoggerService)
    private readonly apiLogger: ApiLoggerService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const startedAt = Date.now();
    const path = req.originalUrl?.split('?')[0] || req.url;

    return next.handle().pipe(
      tap({
        next: (responseBody) => {
          const durationMs = Date.now() - startedAt;
          this.logger.log(`${req.method} ${path} ${res.statusCode} ${durationMs}ms`);

          // Avoid recursive log noise when reading /api/logs itself
          if (path !== '/api/logs') {
            this.apiLogger.append({
              eventType: 'http_read',
              method: req.method,
              path,
              statusCode: res.statusCode,
              durationMs,
              summary: `${req.method} ${path} -> ${res.statusCode} (${durationMs}ms)`,
              readData: this.summarizeResponse(path, responseBody),
            });
          }
        },
        error: (err) => {
          const durationMs = Date.now() - startedAt;
          this.logger.warn(`${req.method} ${path} ERROR ${durationMs}ms`);
          this.apiLogger.append({
            eventType: 'http_error',
            method: req.method,
            path,
            statusCode: typeof err?.status === 'number' ? err.status : 500,
            durationMs,
            summary: `${req.method} ${path} error (${durationMs}ms)`,
          });
        },
      }),
    );
  }

  private summarizeResponse(path: string, body: unknown): Record<string, unknown> | undefined {
    if (!body || typeof body !== 'object') return undefined;
    const obj = body as Record<string, unknown>;

    if (path.startsWith('/api/deals') && !path.endsWith('/outcome')) {
      const offers = Array.isArray(obj.offers) ? obj.offers : [];
      return {
        honestState: obj.honestState || 'ok',
        dataSource: obj.dataSource,
        merchant: obj.resolvedMerchantDomain || obj.resolvedMerchantName || obj.merchantQuery,
        offerCount: offers.length,
        storeScanStatus: (obj.storeScan as Record<string, unknown> | undefined)?.scanStatus,
        toolsUsed: (obj.mcpMeta as Record<string, unknown> | undefined)?.toolsUsed,
      };
    }

    if (path.startsWith('/api/verification/')) {
      return {
        honestState: obj.honestState || 'ok',
        dataSource: obj.dataSource,
        status: obj.verificationStatus || obj.confidenceLabel || 'consult',
        category: obj.category,
        skinType: (obj.skinProfile as Record<string, unknown> | undefined)?.skinType,
        blemishType: (obj.skinProfile as Record<string, unknown> | undefined)?.blemishType,
        toolsUsed: (obj.mcpMeta as Record<string, unknown> | undefined)?.toolsUsed,
      };
    }

    return undefined;
  }
}
