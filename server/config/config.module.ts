import { Injectable, Global, Module } from '@nestjs/common';

export type FallbackSetting = 'auto' | 'true' | 'false';

export interface EndpointStatusSnapshot {
  truthVerification: {
    endpoint: string;
    scope: 'fact_checking';
    mode: 'live_mcp' | 'sample_preview';
    authMethod: 'api_key' | 'oauth_token' | 'oauth_client_credentials' | 'none';
    configured: boolean;
  };
  dealsResolution: {
    endpoint: string;
    scope: 'promo_codes';
    mode: 'live_mcp' | 'sample_preview';
    authMethod: 'api_key' | 'oauth_token' | 'oauth_client_credentials' | 'none';
    configured: boolean;
  };
  strictSeparation: boolean;
}

@Injectable()
export class AppConfigService {
  readonly port: number = Number(process.env.PORT || 3000);
  readonly truthMcpUrl: string =
    process.env.AXIOMS_TRUTH_MCP_URL?.trim() || 'https://mcp.axioms.ai/mcp';
  readonly dealsMcpUrl: string =
    process.env.AXIOMS_DEALS_MCP_URL?.trim() || 'https://mcp.axioms.ai/mcp/deals';
  readonly oauthTokenUrl: string =
    process.env.AXIOMS_OAUTH_TOKEN_URL?.trim() || 'https://auth.axioms.ai/oauth/token';

  get apiKey(): string {
    return process.env.AXIOMS_API_KEY?.trim() || '';
  }

  get oauthAccessToken(): string {
    return process.env.AXIOMS_OAUTH_ACCESS_TOKEN?.trim() || '';
  }

  get oauthClientId(): string {
    return process.env.AXIOMS_OAUTH_CLIENT_ID?.trim() || '';
  }

  get oauthClientSecret(): string {
    return process.env.AXIOMS_OAUTH_CLIENT_SECRET?.trim() || '';
  }

  get fallbackSetting(): FallbackSetting {
    const raw = (process.env.AXIOMS_USE_MOCK_FALLBACK || 'auto').trim().toLowerCase();
    if (raw === 'true' || raw === '1') return 'true';
    if (raw === 'false' || raw === '0') return 'false';
    return 'auto';
  }

  get authMethod(): 'api_key' | 'oauth_token' | 'oauth_client_credentials' | 'none' {
    if (this.apiKey) return 'api_key';
    if (this.oauthAccessToken) return 'oauth_token';
    if (this.oauthClientId && this.oauthClientSecret) return 'oauth_client_credentials';
    return 'none';
  }

  get hasCredentials(): boolean {
    return this.authMethod !== 'none';
  }

  get shouldUseMockFallback(): boolean {
    if (this.fallbackSetting === 'true') return true;
    if (this.fallbackSetting === 'false') return false;
    return !this.hasCredentials;
  }

  getStatusSnapshot(): EndpointStatusSnapshot {
    const mode = this.shouldUseMockFallback ? 'sample_preview' : 'live_mcp';
    return {
      truthVerification: {
        endpoint: this.truthMcpUrl,
        scope: 'fact_checking',
        mode,
        authMethod: this.authMethod,
        configured: this.hasCredentials,
      },
      dealsResolution: {
        endpoint: this.dealsMcpUrl,
        scope: 'promo_codes',
        mode,
        authMethod: this.authMethod,
        configured: this.hasCredentials,
      },
      strictSeparation: true,
    };
  }
}

@Global()
@Module({
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class ConfigModule {}
