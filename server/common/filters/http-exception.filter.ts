import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'An unexpected server error occurred.';
    let code = 'INTERNAL_ERROR';
    let errorName = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const body = exceptionResponse as Record<string, unknown>;
        if (typeof body.message === 'string' || Array.isArray(body.message)) {
          message = body.message as string | string[];
        }
        if (typeof body.error === 'string') {
          errorName = body.error;
        }
        if (typeof body.code === 'string') {
          code = body.code;
        }
      }

      if (status === HttpStatus.BAD_REQUEST) {
        code = code === 'INTERNAL_ERROR' ? 'VALIDATION_ERROR' : code;
        errorName = 'Bad Request';
      } else if (status === HttpStatus.BAD_GATEWAY || status === HttpStatus.SERVICE_UNAVAILABLE) {
        code = code === 'INTERNAL_ERROR' ? 'UPSTREAM_MCP_ERROR' : code;
      }
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled error on ${request.method} ${request.url}: ${exception.message}`);
    }

    response.status(status).json({
      statusCode: status,
      error: errorName,
      code,
      message,
      path: request.originalUrl?.split('?')[0] || request.url,
      timestamp: new Date().toISOString(),
    });
  }
}
