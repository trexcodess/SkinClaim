import { Injectable, Inject, Logger, Module, Global, BadGatewayException } from '@nestjs/common';
import { AppConfigService } from '../config/config.module.ts';
import { ApiLoggerService } from '../common/logger/api-logger.module.ts';
import { detectHonestStateFromText } from '../common/filters/http-exception.filter.ts';

export type McpScope = 'fact_checking' | 'promo_codes';
export type McpHonestIssue = 'rate_capped' | 'rate_limited' | 'merchant_not_found';

export interface McpToolDefinition {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
}

export interface McpCallResult {
  toolUsed: string;
  content: unknown;
  rawText?: string;
  honestIssue?: McpHonestIssue;
  retryAfterSeconds?: number;
}

interface CachedOAuthToken {
  accessToken: string;
  expiresAtMs: number;
}

interface McpSessionState {
  sessionId?: string;
  tools?: McpToolDefinition[];
  initializedAt?: number;
}

export class McpHonestStateSignal extends Error {
  readonly issue: McpHonestIssue;
  readonly toolName: string;
  readonly retryAfterSeconds?: number;

  constructor(
    issue: McpHonestIssue,
    toolName: string,
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.issue = issue;
    this.toolName = toolName;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

@Injectable()
export class McpClientService {
  private readonly logger = new Logger(McpClientService.name);
  private readonly tokenCache = new Map<McpScope, CachedOAuthToken>();
  private readonly sessionCache = new Map<string, McpSessionState>();
  private rpcCounter = 1;

  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
    @Inject(ApiLoggerService)
    private readonly apiLogger: ApiLoggerService,
  ) {}

  private endpointForScope(scope: McpScope): string {
    return scope === 'fact_checking' ? this.config.truthMcpUrl : this.config.dealsMcpUrl;
  }

  private async getBearerToken(scope: McpScope): Promise<string | null> {
    if (this.config.apiKey) {
      return this.config.apiKey;
    }

    if (this.config.oauthAccessToken) {
      return this.config.oauthAccessToken;
    }

    if (this.config.oauthClientId && this.config.oauthClientSecret) {
      const cached = this.tokenCache.get(scope);
      if (cached && cached.expiresAtMs > Date.now() + 30_000) {
        return cached.accessToken;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8_000);
      try {
        const body = new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: this.config.oauthClientId,
          client_secret: this.config.oauthClientSecret,
          scope,
        });

        const res = await fetch(this.config.oauthTokenUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
          signal: controller.signal,
        });

        if (!res.ok) {
          throw new BadGatewayException({
            code: 'MCP_OAUTH_ERROR',
            message: `Axioms OAuth token exchange failed with status ${res.status}.`,
          });
        }

        const tokenJson = (await res.json()) as {
          access_token?: string;
          expires_in?: number;
        };

        if (!tokenJson.access_token) {
          throw new BadGatewayException({
            code: 'MCP_OAUTH_ERROR',
            message: 'Axioms OAuth token endpoint did not return an access_token.',
          });
        }

        const ttlMs = Math.max(60, Number(tokenJson.expires_in || 3600)) * 1000;
        this.tokenCache.set(scope, {
          accessToken: tokenJson.access_token,
          expiresAtMs: Date.now() + ttlMs,
        });
        return tokenJson.access_token;
      } finally {
        clearTimeout(timer);
      }
    }

    return null;
  }

  private parseMcpPayload(rawText: string, contentType: string | null): Record<string, unknown> {
    const trimmed = rawText.trim();
    if (!trimmed) {
      return {};
    }

    if (contentType?.includes('text/event-stream') || trimmed.startsWith('event:') || trimmed.startsWith('data:')) {
      const lines = trimmed.split(/\r?\n/);
      let lastJson: Record<string, unknown> | null = null;
      for (const line of lines) {
        if (line.startsWith('data:')) {
          const payload = line.slice(5).trim();
          if (payload && payload !== '[DONE]') {
            try {
              lastJson = JSON.parse(payload) as Record<string, unknown>;
            } catch {
              // Skip non-JSON SSE control lines
            }
          }
        }
      }
      if (lastJson) {
        return lastJson;
      }
    }

    return JSON.parse(trimmed) as Record<string, unknown>;
  }

  private extractRetryAfter(headerValue: string | null): number | undefined {
    if (!headerValue) return undefined;
    const numeric = Number(headerValue);
    if (!Number.isNaN(numeric) && numeric >= 0) {
      return Math.round(numeric);
    }
    return undefined;
  }

  private async sendRpc(
    endpoint: string,
    token: string | null,
    method: string,
    params?: Record<string, unknown>,
    isNotification = false,
  ): Promise<Record<string, unknown>> {
    const state = this.sessionCache.get(endpoint) || {};
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      if (state.sessionId) {
        headers['Mcp-Session-Id'] = state.sessionId;
      }

      const payload: Record<string, unknown> = {
        jsonrpc: '2.0',
        method,
      };
      if (!isNotification) {
        payload.id = this.rpcCounter++;
      }
      if (params !== undefined) {
        payload.params = params;
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      const returnedSessionId = response.headers.get('mcp-session-id');
      if (returnedSessionId) {
        this.sessionCache.set(endpoint, { ...state, sessionId: returnedSessionId });
      }

      const retryAfter = this.extractRetryAfter(response.headers.get('retry-after'));

      if (!response.ok) {
        const bodyText = await response.text().catch(() => '');
        const honestIssue = detectHonestStateFromText(bodyText, response.status);
        if (honestIssue) {
          throw new McpHonestStateSignal(
            honestIssue,
            String(params?.name || method),
            bodyText || `Upstream returned ${honestIssue}`,
            retryAfter,
          );
        }
        throw new BadGatewayException({
          code: 'UPSTREAM_MCP_HTTP_ERROR',
          message: `MCP endpoint returned HTTP ${response.status}.`,
        });
      }

      if (isNotification || response.status === 202) {
        return {};
      }

      const text = await response.text();
      const parsed = this.parseMcpPayload(text, response.headers.get('content-type'));

      if (parsed.error && typeof parsed.error === 'object') {
        const err = parsed.error as { message?: string; code?: number };
        const honestIssue = detectHonestStateFromText(err.message || '', err.code);
        if (honestIssue) {
          throw new McpHonestStateSignal(
            honestIssue,
            String(params?.name || method),
            err.message || honestIssue,
            retryAfter,
          );
        }
        throw new BadGatewayException({
          code: 'UPSTREAM_MCP_RPC_ERROR',
          message: err.message || 'Upstream MCP returned a JSON-RPC error.',
        });
      }

      return parsed;
    } catch (err) {
      if (err instanceof BadGatewayException || err instanceof McpHonestStateSignal) {
        throw err;
      }
      const reason = err instanceof Error && err.name === 'AbortError'
        ? 'Upstream MCP request timed out.'
        : 'Unable to reach Axioms.ai MCP endpoint.';
      this.logger.warn(`${method} failed for ${endpoint}: ${reason}`);
      throw new BadGatewayException({
        code: 'UPSTREAM_MCP_UNREACHABLE',
        message: reason,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSessionAndTools(scope: McpScope): Promise<{
    endpoint: string;
    token: string | null;
    tools: McpToolDefinition[];
  }> {
    const endpoint = this.endpointForScope(scope);
    const token = await this.getBearerToken(scope);
    const cached = this.sessionCache.get(endpoint);

    if (cached?.tools && cached.initializedAt && Date.now() - cached.initializedAt < 5 * 60_000) {
      return { endpoint, token, tools: cached.tools };
    }

    await this.sendRpc(endpoint, token, 'initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'SkinClaim-and-Code', version: '1.0.0' },
    });

    await this.sendRpc(endpoint, token, 'notifications/initialized', undefined, true);

    const toolsResp = await this.sendRpc(endpoint, token, 'tools/list', {});
    const result = (toolsResp.result || {}) as { tools?: McpToolDefinition[] };
    const tools = Array.isArray(result.tools) ? result.tools : [];

    const existing = this.sessionCache.get(endpoint) || {};
    this.sessionCache.set(endpoint, {
      ...existing,
      tools,
      initializedAt: Date.now(),
    });

    return { endpoint, token, tools };
  }

  private inspectContentForHonestIssue(content: unknown): McpHonestIssue | undefined {
    if (!content) return undefined;
    if (typeof content === 'string') {
      return detectHonestStateFromText(content);
    }
    if (typeof content === 'object') {
      const obj = content as Record<string, unknown>;
      const probe = [obj.status, obj.code, obj.error, obj.state, obj.reason, obj.message]
        .filter(Boolean)
        .map(String)
        .join(' ');
      return detectHonestStateFromText(probe);
    }
    return undefined;
  }

  async callTool(
    scope: McpScope,
    preferredToolNames: string[],
    args: Record<string, unknown>,
  ): Promise<McpCallResult> {
    const { endpoint, token, tools } = await this.ensureSessionAndTools(scope);

    const discoveredNames = tools.map((t) => t.name);
    const matchedTool =
      preferredToolNames.find((candidate) => discoveredNames.includes(candidate)) ||
      preferredToolNames[0] ||
      discoveredNames[0];

    if (!matchedTool) {
      throw new BadGatewayException({
        code: 'MCP_NO_MATCHING_TOOL',
        message: `No compatible tool found on ${scope} MCP server.`,
      });
    }

    let rpcResp: Record<string, unknown>;
    try {
      rpcResp = await this.sendRpc(endpoint, token, 'tools/call', {
        name: matchedTool,
        arguments: args,
      });
    } catch (err) {
      if (err instanceof McpHonestStateSignal) {
        this.apiLogger.append({
          eventType: 'mcp_tool_read',
          toolName: matchedTool,
          scope,
          dataSource: 'live_mcp',
          summary: `MCP tool ${matchedTool} surfaced honest state: ${err.issue}`,
          readData: { args, honestIssue: err.issue, retryAfterSeconds: err.retryAfterSeconds },
        });
        return {
          toolUsed: matchedTool,
          content: { status: err.issue, message: err.message },
          honestIssue: err.issue,
          retryAfterSeconds: err.retryAfterSeconds,
        };
      }
      throw err;
    }

    const result = (rpcResp.result || {}) as {
      content?: Array<{ type?: string; text?: string; json?: unknown }>;
      structuredContent?: unknown;
      isError?: boolean;
    };

    if (result.isError) {
      const errorText = result.content?.find((c) => c.text)?.text || 'MCP tool execution failed.';
      const honestIssue = detectHonestStateFromText(errorText);
      if (honestIssue) {
        this.apiLogger.append({
          eventType: 'mcp_tool_read',
          toolName: matchedTool,
          scope,
          dataSource: 'live_mcp',
          summary: `MCP tool ${matchedTool} surfaced honest state: ${honestIssue}`,
          readData: { args, honestIssue, message: errorText },
        });
        return {
          toolUsed: matchedTool,
          content: { status: honestIssue, message: errorText },
          rawText: errorText,
          honestIssue,
        };
      }
      throw new BadGatewayException({
        code: 'UPSTREAM_MCP_TOOL_ERROR',
        message: errorText,
      });
    }

    if (result.structuredContent !== undefined) {
      const honestIssue = this.inspectContentForHonestIssue(result.structuredContent);
      this.apiLogger.append({
        eventType: 'mcp_tool_read',
        toolName: matchedTool,
        scope,
        dataSource: 'live_mcp',
        summary: honestIssue
          ? `MCP tool ${matchedTool} (${scope}) returned ${honestIssue}`
          : `MCP tool ${matchedTool} (${scope}) returned structured data`,
        readData: { args, result: result.structuredContent },
      });
      return {
        toolUsed: matchedTool,
        content: result.structuredContent,
        ...(honestIssue ? { honestIssue } : {}),
      };
    }

    const textBlock = result.content?.find((c) => typeof c.text === 'string')?.text;
    if (textBlock) {
      try {
        const parsedJson = JSON.parse(textBlock) as unknown;
        const honestIssue = this.inspectContentForHonestIssue(parsedJson);
        this.apiLogger.append({
          eventType: 'mcp_tool_read',
          toolName: matchedTool,
          scope,
          dataSource: 'live_mcp',
          summary: honestIssue
            ? `MCP tool ${matchedTool} (${scope}) returned ${honestIssue}`
            : `MCP tool ${matchedTool} (${scope}) returned JSON payload`,
          readData: { args, result: parsedJson },
        });
        return {
          toolUsed: matchedTool,
          content: parsedJson,
          rawText: textBlock,
          ...(honestIssue ? { honestIssue } : {}),
        };
      } catch {
        const honestIssue = detectHonestStateFromText(textBlock);
        this.apiLogger.append({
          eventType: 'mcp_tool_read',
          toolName: matchedTool,
          scope,
          dataSource: 'live_mcp',
          summary: `MCP tool ${matchedTool} (${scope}) returned text`,
          readData: { args, text: textBlock },
        });
        return {
          toolUsed: matchedTool,
          content: { summary: textBlock },
          rawText: textBlock,
          ...(honestIssue ? { honestIssue } : {}),
        };
      }
    }

    this.apiLogger.append({
      eventType: 'mcp_tool_read',
      toolName: matchedTool,
      scope,
      dataSource: 'live_mcp',
      summary: `MCP tool ${matchedTool} (${scope}) completed`,
      readData: { args },
    });
    return { toolUsed: matchedTool, content: result.content ?? {} };
  }
}

@Global()
@Module({
  providers: [McpClientService],
  exports: [McpClientService],
})
export class McpClientModule {}
