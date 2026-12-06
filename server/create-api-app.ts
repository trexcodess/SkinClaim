import 'reflect-metadata';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter, type NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.ts';
import { ApiLoggerService } from './common/logger/api-logger.module.ts';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor.ts';
import { AllExceptionsFilter } from './common/filters/http-exception.filter.ts';

export interface NestExpressContext {
  app: NestExpressApplication;
  expressApp: Express;
}

export async function createApiExpressApp(
  beforeNestInit?: (expressApp: Express) => Promise<void> | void,
): Promise<NestExpressContext> {
  const expressApp = express();

  if (beforeNestInit) {
    await beforeNestInit(expressApp);
  }

  // Handle runtimes (e.g. Vercel Node serverless) where req.body may already be parsed
  expressApp.use('/api', (req: Request & { _body?: boolean }, _res: Response, next: NextFunction) => {
    if (req.body !== undefined && !req._body) {
      req._body = true;
    }
    next();
  });

  expressApp.use('/api', express.json());
  expressApp.use('/api', express.urlencoded({ extended: true }));

  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(expressApp),
    {
      logger: ['log', 'warn', 'error'],
      bodyParser: false,
    },
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new LoggingInterceptor(app.get(ApiLoggerService)));
  app.useGlobalFilters(new AllExceptionsFilter());

  await app.init();

  return { app, expressApp };
}
