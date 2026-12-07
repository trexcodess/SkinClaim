import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Controller, Get, Global, Inject, Injectable, Module, Req } from '@nestjs/common';
import type { Request } from 'express';

export interface ApiReadLogEntry {
  timestamp: string;
  eventType: 'http_read' | 'mcp_tool_read' | 'http_error';
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  toolName?: string;
  scope?: 'fact_checking' | 'promo_codes';
  dataSource?: 'live_mcp' | 'sample_preview';
  summary: string;
  readData?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  'authorization',
  'api_key',
  'apikey',
  'access_token',
  'client_secret',
  'token',
  'secret',
  'password',
]);

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[Truncated]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.length > 320 ? `${value.slice(0, 317)}...` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 12).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

@Injectable()
export class ApiLoggerService {
  private readonly logsDir: string;
  private readonly logFilePath: string;
  private readonly memoryEntries: ApiReadLogEntry[] = [];
  private diskWritable = true;

  constructor() {
    const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
    const rootBase = isServerless ? path.resolve(os.tmpdir(), 'skinclaim-logs') : path.resolve(process.cwd(), 'logs');
    const resolvedFile = path.resolve(rootBase, 'api-reads.log');
    if (!resolvedFile.startsWith(rootBase + path.sep)) {
      throw new Error('Invalid log file path configuration.');
    }
    this.logsDir = rootBase;
    this.logFilePath = resolvedFile;
    this.ensureDirSafe();
  }

  getLogFileRelativePath(): string {
    return process.env.VERCEL || !this.diskWritable
      ? '/tmp/skinclaim-logs/api-reads.log'
      : 'logs/api-reads.log';
  }

  private ensureDirSafe(): void {
    try {
      if (!fs.existsSync(this.logsDir)) {
        fs.mkdirSync(this.logsDir, { recursive: true });
      }
    } catch {
      this.diskWritable = false;
    }
  }

  append(entry: Omit<ApiReadLogEntry, 'timestamp'>): void {
    const fullEntry: ApiReadLogEntry = {
      timestamp: new Date().toISOString(),
      ...entry,
      readData: entry.readData
        ? (sanitizeValue(entry.readData) as Record<string, unknown>)
        : undefined,
    };

    this.memoryEntries.push(fullEntry);
    if (this.memoryEntries.length > 100) {
      this.memoryEntries.shift();
    }

    if (!this.diskWritable) return;
    try {
      this.ensureDirSafe();
      if (this.diskWritable) {
        fs.appendFileSync(this.logFilePath, `${JSON.stringify(fullEntry)}\n`, 'utf8');
      }
    } catch {
      this.diskWritable = false;
    }
  }

  readRecent(limit = 40): ApiReadLogEntry[] {
    const safeLimit = Math.max(1, Math.min(100, Number(limit) || 40));

    try {
      if (this.diskWritable && fs.existsSync(this.logFilePath)) {
        const raw = fs.readFileSync(this.logFilePath, 'utf8');
        const lines = raw.trim().split(/\r?\n/).filter(Boolean);
        const slice = lines.slice(-safeLimit).reverse();
        const parsed: ApiReadLogEntry[] = [];
        for (const line of slice) {
          try {
            parsed.push(JSON.parse(line) as ApiReadLogEntry);
          } catch {
            // Skip malformed log lines
          }
        }
        if (parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fall back to in-memory buffer
    }

    return [...this.memoryEntries].slice(-safeLimit).reverse();
  }
}

@Controller('api/logs')
export class ApiLogsController {
  constructor(
    @Inject(ApiLoggerService)
    private readonly apiLogger: ApiLoggerService,
  ) {}

  @Get()
  getRecentLogs(@Req() req: Request) {
    const rawLimit = typeof req.query?.limit === 'string' ? req.query.limit : undefined;
    const parsedLimit = rawLimit ? Number(rawLimit) : 40;
    return {
      logFile: this.apiLogger.getLogFileRelativePath(),
      entries: this.apiLogger.readRecent(Number.isNaN(parsedLimit) ? 40 : parsedLimit),
    };
  }
}

@Global()
@Module({
  controllers: [ApiLogsController],
  providers: [ApiLoggerService],
  exports: [ApiLoggerService],
})
export class ApiLoggerModule {}
