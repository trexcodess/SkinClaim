import fs from 'node:fs';
import path from 'node:path';
import { Controller, Get, Global, Inject, Injectable, Module, Query } from '@nestjs/common';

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

  constructor() {
    const baseDir = path.resolve(process.cwd(), 'logs');
    const resolvedFile = path.resolve(baseDir, 'api-reads.log');
    if (!resolvedFile.startsWith(baseDir + path.sep)) {
      throw new Error('Invalid log file path configuration.');
    }
    this.logsDir = baseDir;
    this.logFilePath = resolvedFile;
    this.ensureDir();
  }

  getLogFileRelativePath(): string {
    return 'logs/api-reads.log';
  }

  private ensureDir(): void {
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true });
    }
  }

  append(entry: Omit<ApiReadLogEntry, 'timestamp'>): void {
    try {
      this.ensureDir();
      const fullEntry: ApiReadLogEntry = {
        timestamp: new Date().toISOString(),
        ...entry,
        readData: entry.readData
          ? (sanitizeValue(entry.readData) as Record<string, unknown>)
          : undefined,
      };
      fs.appendFileSync(this.logFilePath, `${JSON.stringify(fullEntry)}\n`, 'utf8');
    } catch {
      // Never crash request handling if disk log write fails
    }
  }

  readRecent(limit = 40): ApiReadLogEntry[] {
    try {
      if (!fs.existsSync(this.logFilePath)) {
        return [];
      }
      const raw = fs.readFileSync(this.logFilePath, 'utf8');
      const lines = raw.trim().split(/\r?\n/).filter(Boolean);
      const safeLimit = Math.max(1, Math.min(100, Number(limit) || 40));
      const slice = lines.slice(-safeLimit).reverse();
      const parsed: ApiReadLogEntry[] = [];
      for (const line of slice) {
        try {
          parsed.push(JSON.parse(line) as ApiReadLogEntry);
        } catch {
          // Skip malformed log lines
        }
      }
      return parsed;
    } catch {
      return [];
    }
  }
}

@Controller('api/logs')
export class ApiLogsController {
  constructor(
    @Inject(ApiLoggerService)
    private readonly apiLogger: ApiLoggerService,
  ) {}

  @Get()
  getRecentLogs(@Query('limit') limit?: string) {
    const parsedLimit = limit ? Number(limit) : 40;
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
