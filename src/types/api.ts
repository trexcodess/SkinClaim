export type SkinType = 'dry' | 'oily' | 'combo' | 'sensitive';
export type PrimaryGoal = 'barrier' | 'blemishes' | 'tone' | 'hydration';

export type VerificationStatus =
  | 'verified'
  | 'conditional'
  | 'unsupported'
  | 'pending'
  | 'not_covered';

export interface EvidenceSource {
  title: string;
  authority?: string;
  year?: string;
}

export interface VerificationVerdict {
  dataSource: 'live_mcp' | 'sample_preview';
  verificationStatus: VerificationStatus;
  statusLabel: string;
  summary: string;
  productName: string;
  brand: string;
  claim: string;
  skinProfile: {
    skinType: SkinType;
    primaryGoal: PrimaryGoal;
  };
  scopeConditions: string[];
  caveatsAndDisqualifiers: string[];
  skinProfileFitNotes: string[];
  activePairingGuidance: string | null;
  evidenceSources: EvidenceSource[];
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'fact_checking';
    toolUsed: string;
    isSamplePreview: boolean;
    notice?: string;
  };
}

export interface VerifiedDealOffer {
  id: string;
  code: string | null;
  title: string;
  description: string;
  verificationStatus: 'verified' | 'community_tested' | 'unverified';
  successRate: number | null;
  lastVerifiedAt: string | null;
  minSpend: number | null;
  channelNotes: string | null;
  deal_url: string | null;
  store_url: string | null;
  reveal_url: string | null;
  appliesToSubtotal: boolean | null;
  amountNeededForMinSpend: number | null;
  feedbackSummary?: {
    worked: number;
    failed: number;
    expired: number;
    not_applicable: number;
  };
}

export interface DealsLookupResponse {
  dataSource: 'live_mcp' | 'sample_preview';
  merchantQuery: string;
  resolvedMerchantName: string;
  resolvedMerchantDomain: string | null;
  subtotal: number | null;
  offers: VerifiedDealOffer[];
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'promo_codes';
    toolUsed: string;
    isSamplePreview: boolean;
    notice?: string;
  };
}

export type DealOutcome = 'worked' | 'failed' | 'expired' | 'not_applicable';

export interface DealOutcomeResponse {
  recorded: boolean;
  dataSource: 'live_mcp' | 'sample_preview';
  merchant: string;
  dealId: string;
  outcome: DealOutcome;
  message: string;
  updatedOfferStats?: VerifiedDealOffer['feedbackSummary'];
  recordedAt: string;
}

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
