export type SkinType = 'dry' | 'oily' | 'combo' | 'sensitive';
export type BlemishType =
  | 'whiteheads'
  | 'blackheads'
  | 'inflamed_pimples'
  | 'dark_marks'
  | 'prevention';
export type ProductCategory =
  | 'cleanser'
  | 'exfoliant'
  | 'serum'
  | 'moisturizer'
  | 'sunscreen'
  | 'spot_patch';
export type PrimaryGoal = 'barrier' | 'blemishes' | 'tone' | 'hydration';

export type VerificationStatus =
  | 'verified'
  | 'conditional'
  | 'unsupported'
  | 'pending'
  | 'not_covered'
  | 'rate_capped'
  | 'rate_limited';

export type TruthHonestState =
  | 'ok'
  | 'rate_capped'
  | 'rate_limited'
  | 'pending'
  | 'not_covered';

export type DealsHonestState =
  | 'ok'
  | 'rate_capped'
  | 'rate_limited'
  | 'merchant_not_found';

export interface EvidenceSource {
  title: string;
  authority?: string;
  year?: string;
}

export interface CategoryConsultResult {
  honestState: TruthHonestState;
  retryAfterSeconds?: number;
  stateNotice?: string;
  dataSource: 'live_mcp' | 'sample_preview';
  skinProfile: {
    skinType: SkinType;
    blemishType: BlemishType;
    category: ProductCategory;
  };
  headline: string;
  whatActuallyMatters: string[];
  lookForIngredients: Array<{ ingredient: string; why: string }>;
  skipOrWatchOut: Array<{ label: string; why: string }>;
  poreClogRisk: string;
  teenRoutineTip: string;
  groundedFacts: string[];
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'fact_checking';
    toolsUsed: string[];
    isSamplePreview: boolean;
    notice?: string;
  };
}

export interface AskQuestionResult {
  honestState: TruthHonestState;
  retryAfterSeconds?: number;
  stateNotice?: string;
  dataSource: 'live_mcp' | 'sample_preview';
  question: string;
  skinProfile: {
    skinType: SkinType;
    blemishType: BlemishType;
    category: ProductCategory;
  };
  answerTitle: string;
  directAnswer: string;
  keyTakeaways: string[];
  watchOuts: string[];
  confidenceLabel: 'Grounded Science' | 'Needs More Context' | 'Service Throttled';
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'fact_checking';
    toolsUsed: string[];
    isSamplePreview: boolean;
    notice?: string;
  };
}

export interface VerificationVerdict {
  honestState: TruthHonestState;
  retryAfterSeconds?: number;
  stateNotice?: string;
  dataSource: 'live_mcp' | 'sample_preview';
  verificationStatus: VerificationStatus;
  statusLabel: string;
  summary: string;
  productName: string;
  brand: string;
  claim: string;
  skinProfile: {
    skinType: SkinType;
    blemishType: BlemishType;
    category: ProductCategory;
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
    toolsUsed: string[];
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
  worksLikelihood: 'High Chance' | 'Tested' | 'Unverified';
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

export interface StoreScanReport {
  merchantName: string;
  domain: string | null;
  scanStatus:
    | 'verified_store'
    | 'partner_retailer_recommended'
    | 'limited_history'
    | 'merchant_not_found'
    | 'rate_capped'
    | 'rate_limited';
  scanLabel: string;
  lastScannedAt: string;
  trustHighlights: string[];
  checkoutNotes: string;
  activeVerifiedCount: number;
  totalTrackedCodes: number;
  medianSuccessRate: number | null;
}

export interface DealsLookupResponse {
  honestState: DealsHonestState;
  retryAfterSeconds?: number;
  stateNotice?: string;
  dataSource: 'live_mcp' | 'sample_preview';
  merchantQuery: string;
  resolvedMerchantName: string;
  resolvedMerchantDomain: string | null;
  subtotal: number | null;
  storeScan: StoreScanReport;
  offers: VerifiedDealOffer[];
  checkedAt: string;
  mcpMeta: {
    endpoint: string;
    scope: 'promo_codes';
    toolUsed: string;
    toolsUsed: string[];
    isSamplePreview: boolean;
    notice?: string;
  };
}

export type DealOutcome = 'worked' | 'failed' | 'expired' | 'not_applicable';

export interface DealOutcomeResponse {
  honestState: DealsHonestState;
  retryAfterSeconds?: number;
  recorded: boolean;
  dataSource: 'live_mcp' | 'sample_preview';
  merchant: string;
  dealId: string;
  outcome: DealOutcome;
  toolUsed: string;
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

export interface ApiLogsResponse {
  logFile: string;
  entries: ApiReadLogEntry[];
}
