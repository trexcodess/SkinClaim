import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Injectable,
  Logger,
  Module,
  Post,
  Query,
  ValidationPipe,
} from '@nestjs/common';
import { AppConfigService } from '../config/config.module.ts';
import { ApiLoggerService } from '../common/logger/api-logger.module.ts';
import { McpClientModule, McpClientService } from '../mcp/mcp-client.module.ts';
import { DealsQueryDto } from './dto/deals-query.dto.ts';
import { DealOutcome, DealOutcomeDto } from './dto/deal-outcome.dto.ts';

export type DealsHonestState =
  | 'ok'
  | 'rate_capped'
  | 'rate_limited'
  | 'merchant_not_found';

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

interface SampleMerchantCatalog {
  exactDomains: string[];
  exactBrandNames: string[];
  displayName: string;
  canonicalDomain: string;
  storeScan: Omit<StoreScanReport, 'activeVerifiedCount' | 'totalTrackedCodes' | 'medianSuccessRate'>;
  offers: Array<
    Omit<VerifiedDealOffer, 'appliesToSubtotal' | 'amountNeededForMinSpend' | 'worksLikelihood'>
  >;
}

const SAMPLE_DEALS_CATALOG: SampleMerchantCatalog[] = [
  {
    exactDomains: ['paulaschoice.com', 'www.paulaschoice.com'],
    exactBrandNames: ["paula's choice", 'paulas choice'],
    displayName: "Paula's Choice",
    canonicalDomain: 'paulaschoice.com',
    storeScan: {
      merchantName: "Paula's Choice",
      domain: 'paulaschoice.com',
      scanStatus: 'verified_store',
      scanLabel: 'Verified Official Store · Active Codes Available',
      lastScannedAt: '2026-12-06T12:10:00Z',
      trustHighlights: [
        'Official brand storefront verified in SimplyCodes registry',
        'Supports single promo code box during web checkout',
        'Auto-applied free shipping tier stacks cleanly with eligible codes',
      ],
      checkoutNotes: 'Promo box appears on the right-side Bag summary before payment.',
    },
    offers: [
      {
        id: 'pc-verified-20',
        code: 'ROUTINE20',
        title: '20% Off Orders $65+',
        description: 'Verified sitewide discount on full-size exfoliants, cleansers, and moisturizers.',
        verificationStatus: 'verified',
        successRate: 94,
        lastVerifiedAt: '2026-12-06T09:15:00Z',
        minSpend: 65,
        channelNotes: 'Direct DTC sitewide · Excludes kits & gift sets',
        deal_url: 'https://simplycodes.com/store/paulaschoice.com#deal-pc-verified-20',
        store_url: 'https://www.paulaschoice.com',
        reveal_url: 'https://simplycodes.com/store/paulaschoice.com?reveal=ROUTINE20',
      },
      {
        id: 'pc-free-ship',
        code: null,
        title: 'Free Standard Shipping on Orders $35+',
        description: 'Automatic cart shipping offer—no promo code needed at checkout.',
        verificationStatus: 'verified',
        successRate: 98,
        lastVerifiedAt: '2026-12-06T08:00:00Z',
        minSpend: 35,
        channelNotes: 'Auto-applied in cart · US orders',
        deal_url: 'https://simplycodes.com/store/paulaschoice.com#deal-pc-free-ship',
        store_url: 'https://www.paulaschoice.com',
        reveal_url: null,
      },
      {
        id: 'pc-welcome-15',
        code: 'WELCOME15',
        title: '15% Off First Order',
        description: 'New-account checkout code verified for single-item orders with no minimum spend.',
        verificationStatus: 'community_tested',
        successRate: 78,
        lastVerifiedAt: '2026-12-04T17:40:00Z',
        minSpend: null,
        channelNotes: 'New customer email required · Single-use',
        deal_url: 'https://simplycodes.com/store/paulaschoice.com#deal-pc-welcome-15',
        store_url: 'https://www.paulaschoice.com',
        reveal_url: 'https://simplycodes.com/store/paulaschoice.com?reveal=WELCOME15',
      },
    ],
  },
  {
    exactDomains: ['dermstore.com', 'www.dermstore.com'],
    exactBrandNames: ['dermstore'],
    displayName: 'Dermstore',
    canonicalDomain: 'dermstore.com',
    storeScan: {
      merchantName: 'Dermstore',
      domain: 'dermstore.com',
      scanStatus: 'verified_store',
      scanLabel: 'Verified Authorized Retailer · Frequent Brand Codes',
      lastScannedAt: '2026-12-06T11:45:00Z',
      trustHighlights: [
        'Authorized multi-brand skincare retailer scanned daily',
        'High checkout pass rate on participating derm brands',
      ],
      checkoutNotes: 'Some prestige brands restrict sitewide coupons—check cart discount preview.',
    },
    offers: [
      {
        id: 'ds-skin-15',
        code: 'SKIN15',
        title: '15% Off Participating Skincare',
        description: 'Verified code on select dermatologist cleansers, SPFs, and barrier creams.',
        verificationStatus: 'verified',
        successRate: 91,
        lastVerifiedAt: '2026-12-06T10:05:00Z',
        minSpend: null,
        channelNotes: 'Online checkout · Brand exclusions apply',
        deal_url: 'https://simplycodes.com/store/dermstore.com#deal-ds-skin-15',
        store_url: 'https://www.dermstore.com',
        reveal_url: 'https://simplycodes.com/store/dermstore.com?reveal=SKIN15',
      },
      {
        id: 'ds-bundle-20',
        code: 'SAVE20',
        title: '20% Off Orders $120+',
        description: 'Tiered basket discount tested on multi-step routines.',
        verificationStatus: 'community_tested',
        successRate: 83,
        lastVerifiedAt: '2026-12-05T14:20:00Z',
        minSpend: 120,
        channelNotes: 'Direct web checkout',
        deal_url: 'https://simplycodes.com/store/dermstore.com#deal-ds-bundle-20',
        store_url: 'https://www.dermstore.com',
        reveal_url: 'https://simplycodes.com/store/dermstore.com?reveal=SAVE20',
      },
    ],
  },
  {
    exactDomains: ['ulta.com', 'www.ulta.com'],
    exactBrandNames: ['ulta', 'ulta beauty'],
    displayName: 'Ulta Beauty',
    canonicalDomain: 'ulta.com',
    storeScan: {
      merchantName: 'Ulta Beauty',
      domain: 'ulta.com',
      scanStatus: 'verified_store',
      scanLabel: 'Verified Store · Best for Drugstore Teen Staples',
      lastScannedAt: '2026-12-06T12:20:00Z',
      trustHighlights: [
        'High-reliability $3.50 off $15+ non-prestige coupon scanned actively',
        'Carries CeraVe, La Roche-Posay, Cetaphil, Hero Cosmetics patches, and PanOxyl',
      ],
      checkoutNotes: 'Apply code in the "Apply Coupon" box in Shopping Bag before checkout.',
    },
    offers: [
      {
        id: 'ulta-350',
        code: '904622',
        title: '$3.50 Off $15+ Non-Prestige Skincare',
        description: 'Works on CeraVe, La Roche-Posay, Cetaphil, PanOxyl, and Hero pimple patches.',
        verificationStatus: 'verified',
        successRate: 96,
        lastVerifiedAt: '2026-12-06T11:10:00Z',
        minSpend: 15,
        channelNotes: 'Valid on mass skincare · Excludes prestige brands',
        deal_url: 'https://simplycodes.com/store/ulta.com#deal-ulta-350',
        store_url: 'https://www.ulta.com',
        reveal_url: 'https://simplycodes.com/store/ulta.com?reveal=904622',
      },
      {
        id: 'ulta-app-10',
        code: 'APP10',
        title: '10% Off Pickup Orders',
        description: 'Buy-online-pick-up-in-store promo verified for Rewards accounts.',
        verificationStatus: 'community_tested',
        successRate: 74,
        lastVerifiedAt: '2026-12-03T19:00:00Z',
        minSpend: 40,
        channelNotes: 'Store pickup / app checkout only',
        deal_url: 'https://simplycodes.com/store/ulta.com#deal-ulta-app-10',
        store_url: 'https://www.ulta.com',
        reveal_url: 'https://simplycodes.com/store/ulta.com?reveal=APP10',
      },
    ],
  },
  {
    exactDomains: ['sephora.com', 'www.sephora.com'],
    exactBrandNames: ['sephora'],
    displayName: 'Sephora',
    canonicalDomain: 'sephora.com',
    storeScan: {
      merchantName: 'Sephora',
      domain: 'sephora.com',
      scanStatus: 'verified_store',
      scanLabel: 'Verified Store · Gift-With-Purchase & Member Shipping',
      lastScannedAt: '2026-12-06T11:55:00Z',
      trustHighlights: [
        'Free standard shipping verified with free Beauty Insider login',
        'Sitewide % off codes are seasonal; GWP sample codes run year-round',
      ],
      checkoutNotes: 'Only one promo code per Sephora order.',
    },
    offers: [
      {
        id: 'seph-ship',
        code: null,
        title: 'Free Standard Shipping for Beauty Insiders',
        description: 'No minimum spend required when signed into a free Beauty Insider account.',
        verificationStatus: 'verified',
        successRate: 99,
        lastVerifiedAt: '2026-12-06T10:30:00Z',
        minSpend: null,
        channelNotes: 'Account sign-in required · US online checkout',
        deal_url: 'https://simplycodes.com/store/sephora.com#deal-seph-ship',
        store_url: 'https://www.sephora.com',
        reveal_url: null,
      },
      {
        id: 'seph-gwp-25',
        code: 'BARRIERMINI',
        title: 'Free Barrier Trial Size with $30+ Order',
        description: 'Beauty Insider deluxe sample offer on skincare orders.',
        verificationStatus: 'verified',
        successRate: 89,
        lastVerifiedAt: '2026-12-06T07:45:00Z',
        minSpend: 30,
        channelNotes: 'Beauty Insider login required · While supplies last',
        deal_url: 'https://simplycodes.com/store/sephora.com#deal-seph-gwp-25',
        store_url: 'https://www.sephora.com',
        reveal_url: 'https://simplycodes.com/store/sephora.com?reveal=BARRIERMINI',
      },
    ],
  },
  {
    exactDomains: ['laroche-posay.us', 'www.laroche-posay.us', 'laroche-posay.com'],
    exactBrandNames: ['la roche-posay', 'la roche posay'],
    displayName: 'La Roche-Posay',
    canonicalDomain: 'laroche-posay.us',
    storeScan: {
      merchantName: 'La Roche-Posay',
      domain: 'laroche-posay.us',
      scanStatus: 'verified_store',
      scanLabel: 'Verified Official Brand Store',
      lastScannedAt: '2026-12-06T10:40:00Z',
      trustHighlights: [
        'Official US storefront verified in SimplyCodes registry',
        'Also eligible for $3.50 off $15+ at ulta.com for smaller single-item orders',
      ],
      checkoutNotes: 'One code per order on official site.',
    },
    offers: [
      {
        id: 'lrp-15-welcome',
        code: 'LRP15',
        title: '15% Off Orders $45+',
        description: 'Verified code on Cicaplast, Toleriane, Effaclar, and Anthelios lines.',
        verificationStatus: 'verified',
        successRate: 88,
        lastVerifiedAt: '2026-12-05T20:15:00Z',
        minSpend: 45,
        channelNotes: 'Official brand store · One code per order',
        deal_url: 'https://simplycodes.com/store/laroche-posay.us#deal-lrp-15',
        store_url: 'https://www.laroche-posay.us',
        reveal_url: 'https://simplycodes.com/store/laroche-posay.us?reveal=LRP15',
      },
    ],
  },
  {
    exactDomains: ['cerave.com', 'www.cerave.com'],
    exactBrandNames: ['cerave'],
    displayName: 'CeraVe',
    canonicalDomain: 'cerave.com',
    storeScan: {
      merchantName: 'CeraVe',
      domain: 'cerave.com',
      scanStatus: 'partner_retailer_recommended',
      scanLabel: 'Catalog Site · Checkout Codes Live at Partner Stores',
      lastScannedAt: '2026-12-06T09:50:00Z',
      trustHighlights: [
        'cerave.com routes buyers to retail partners instead of running a direct cart',
        'Check ulta.com ($3.50 off $15+ code 904622) or target.com for real checkout savings',
      ],
      checkoutNotes: 'No direct checkout cart on cerave.com—look up ulta.com for active codes.',
    },
    offers: [
      {
        id: 'cerave-retail-note',
        code: null,
        title: 'Shop via Retail Partners (Try ulta.com for Active Codes)',
        description: 'CeraVe does not sell via direct cart checkout on cerave.com. Authorized retailers like ulta.com accept verified coupons on CeraVe products.',
        verificationStatus: 'verified',
        successRate: null,
        lastVerifiedAt: '2026-12-06T06:00:00Z',
        minSpend: null,
        channelNotes: 'Check ulta.com or dermstore.com for live checkout codes',
        deal_url: 'https://simplycodes.com/store/cerave.com',
        store_url: 'https://www.cerave.com',
        reveal_url: null,
      },
    ],
  },
  {
    exactDomains: ['theordinary.com', 'www.theordinary.com'],
    exactBrandNames: ['the ordinary'],
    displayName: 'The Ordinary',
    canonicalDomain: 'theordinary.com',
    storeScan: {
      merchantName: 'The Ordinary',
      domain: 'theordinary.com',
      scanStatus: 'verified_store',
      scanLabel: 'Verified Official Store · Rare Promo Code Policy',
      lastScannedAt: '2026-12-06T11:20:00Z',
      trustHighlights: [
        'Official storefront rarely runs year-round % promo codes (already budget-priced)',
        'Free shipping at $25+ is reliably active year-round',
      ],
      checkoutNotes: 'Be skeptical of random coupon sites claiming "40% off The Ordinary" outside November.',
    },
    offers: [
      {
        id: 'to-ship-25',
        code: null,
        title: 'Free Shipping on Orders $25+',
        description: 'Automatic direct-to-consumer shipping threshold on The Ordinary online storefront.',
        verificationStatus: 'verified',
        successRate: 97,
        lastVerifiedAt: '2026-12-06T09:45:00Z',
        minSpend: 25,
        channelNotes: 'Auto-applied at checkout',
        deal_url: 'https://simplycodes.com/store/theordinary.com',
        store_url: 'https://theordinary.com',
        reveal_url: null,
      },
    ],
  },
];

const AMBIGUOUS_MERCHANT_TOKENS = new Set([
  'shop',
  'store',
  'skin',
  'skincare',
  'beauty',
  'deals',
  'promo',
  'cream',
  'serum',
  'cleanser',
]);

@Injectable()
export class DealsService {
  private readonly logger = new Logger(DealsService.name);
  private readonly feedbackLedger = new Map<string, NonNullable<VerifiedDealOffer['feedbackSummary']>>();

  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
    @Inject(McpClientService)
    private readonly mcpClient: McpClientService,
    @Inject(ApiLoggerService)
    private readonly apiLogger: ApiLoggerService,
  ) {}

  async lookupDeals(query: DealsQueryDto): Promise<DealsLookupResponse> {
    const cleaned = this.validateAndNormalizeMerchantInput(query.merchant);
    const subtotal = typeof query.subtotal === 'number' ? query.subtotal : null;

    if (!this.config.shouldUseMockFallback) {
      return this.lookupViaLiveMcp(cleaned, subtotal);
    }

    return this.lookupViaSampleAdapter(cleaned, subtotal);
  }

  async reportOutcome(dto: DealOutcomeDto): Promise<DealOutcomeResponse> {
    const cleanedMerchant = this.validateAndNormalizeMerchantInput(dto.merchant);

    if (!this.config.shouldUseMockFallback) {
      const res = await this.mcpClient.callTool(
        'promo_codes',
        ['report_code_outcome'],
        {
          merchant: cleanedMerchant,
          code_ref: dto.dealId,
          outcome: dto.outcome,
          ...(typeof dto.subtotal === 'number' ? { order_value: dto.subtotal } : {}),
          ...(dto.notes ? { notes: dto.notes } : {}),
        },
      );

      if (res.honestIssue) {
        return {
          honestState: res.honestIssue,
          retryAfterSeconds: res.retryAfterSeconds,
          recorded: false,
          dataSource: 'live_mcp',
          merchant: cleanedMerchant,
          dealId: dto.dealId,
          outcome: dto.outcome,
          toolUsed: res.toolUsed,
          message: `Outcome not sent right now (${res.honestIssue}). No crash—try again shortly.`,
          recordedAt: new Date().toISOString(),
        };
      }

      return {
        honestState: 'ok',
        recorded: true,
        dataSource: 'live_mcp',
        merchant: cleanedMerchant,
        dealId: dto.dealId,
        outcome: dto.outcome,
        toolUsed: res.toolUsed,
        message: `Checkout outcome ("${dto.outcome}") relayed via ${res.toolUsed}.`,
        recordedAt: new Date().toISOString(),
      };
    }

    const key = `${cleanedMerchant.toLowerCase()}::${dto.dealId}`;
    const existing = this.feedbackLedger.get(key) || {
      worked: 0,
      failed: 0,
      expired: 0,
      not_applicable: 0,
    };
    existing[dto.outcome] += 1;
    this.feedbackLedger.set(key, existing);

    this.apiLogger.append({
      eventType: 'mcp_tool_read',
      toolName: 'report_code_outcome',
      scope: 'promo_codes',
      dataSource: 'sample_preview',
      summary: `Recorded outcome "${dto.outcome}" for ${cleanedMerchant} (${dto.dealId})`,
      readData: {
        merchant: cleanedMerchant,
        dealId: dto.dealId,
        code: dto.code || null,
        outcome: dto.outcome,
        updatedStats: existing,
      },
    });

    return {
      honestState: 'ok',
      recorded: true,
      dataSource: 'sample_preview',
      merchant: cleanedMerchant,
      dealId: dto.dealId,
      outcome: dto.outcome,
      toolUsed: 'report_code_outcome',
      message: `Thanks! Marked as "${dto.outcome.replace('_', ' ')}" in session.`,
      updatedOfferStats: { ...existing },
      recordedAt: new Date().toISOString(),
    };
  }

  private validateAndNormalizeMerchantInput(raw: string): string {
    const trimmed = raw.trim();
    if (trimmed.length < 3) {
      throw new BadRequestException({
        code: 'MERCHANT_INPUT_TOO_SHORT',
        message:
          'Enter an exact store domain (like paulaschoice.com) or full brand name (like Paula\'s Choice). We never guess domains.',
      });
    }

    let normalized = trimmed.replace(/^https?:\/\//i, '').split('/')[0].trim();
    if (!normalized) {
      normalized = trimmed;
    }

    if (AMBIGUOUS_MERCHANT_TOKENS.has(normalized.toLowerCase())) {
      throw new BadRequestException({
        code: 'AMBIGUOUS_MERCHANT_INPUT',
        message:
          'Please enter a specific store domain (like ulta.com or dermstore.com) or full brand name instead of a generic word.',
      });
    }

    return normalized;
  }

  private safeHttpUrl(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return trimmed;
      }
      return null;
    } catch {
      return null;
    }
  }

  private likelihoodForOffer(
    status: VerifiedDealOffer['verificationStatus'],
    successRate: number | null,
  ): VerifiedDealOffer['worksLikelihood'] {
    if (status === 'verified' && (successRate === null || successRate >= 80)) {
      return 'High Chance';
    }
    if (status === 'verified' || status === 'community_tested') {
      return 'Tested';
    }
    return 'Unverified';
  }

  private rankOffers(
    offers: Array<Omit<VerifiedDealOffer, 'appliesToSubtotal' | 'amountNeededForMinSpend' | 'worksLikelihood'>>,
    subtotal: number | null,
  ): VerifiedDealOffer[] {
    const hydrated: VerifiedDealOffer[] = offers.map((offer) => {
      const worksLikelihood = this.likelihoodForOffer(offer.verificationStatus, offer.successRate);
      if (subtotal === null || offer.minSpend === null) {
        return {
          ...offer,
          worksLikelihood,
          appliesToSubtotal: offer.minSpend === null ? true : null,
          amountNeededForMinSpend: null,
        };
      }
      const meets = subtotal >= offer.minSpend;
      return {
        ...offer,
        worksLikelihood,
        appliesToSubtotal: meets,
        amountNeededForMinSpend: meets ? 0 : Number((offer.minSpend - subtotal).toFixed(2)),
      };
    });

    const statusWeight = (status: VerifiedDealOffer['verificationStatus']): number => {
      if (status === 'verified') return 3;
      if (status === 'community_tested') return 2;
      return 1;
    };

    return hydrated.sort((a, b) => {
      if (subtotal !== null) {
        const aApplies = a.appliesToSubtotal === true ? 1 : 0;
        const bApplies = b.appliesToSubtotal === true ? 1 : 0;
        if (aApplies !== bApplies) return bApplies - aApplies;
      }
      const sw = statusWeight(b.verificationStatus) - statusWeight(a.verificationStatus);
      if (sw !== 0) return sw;
      return (b.successRate ?? -1) - (a.successRate ?? -1);
    });
  }

  private computeMedianSuccessRate(offers: VerifiedDealOffer[]): number | null {
    const rates = offers
      .map((o) => o.successRate)
      .filter((r): r is number => typeof r === 'number')
      .sort((a, b) => a - b);
    if (rates.length === 0) return null;
    const mid = Math.floor(rates.length / 2);
    return rates.length % 2 !== 0 ? rates[mid] : Math.round((rates[mid - 1] + rates[mid]) / 2);
  }

  private buildHonestStateDealsResponse(
    honestState: Exclude<DealsHonestState, 'ok'>,
    merchant: string,
    subtotal: number | null,
    dataSource: 'live_mcp' | 'sample_preview',
    toolsUsed: string[],
    retryAfterSeconds?: number,
  ): DealsLookupResponse {
    const stateLabelMap: Record<Exclude<DealsHonestState, 'ok'>, string> = {
      rate_capped: 'Store Lookup Cap Reached (rate_capped)',
      rate_limited: 'Slow Down — Briefly Rate Limited (rate_limited)',
      merchant_not_found: 'Store Not Found in Registry (merchant_not_found)',
    };

    const noticeMap: Record<Exclude<DealsHonestState, 'ok'>, string> = {
      rate_capped:
        'SimplyCodes reached the current plan lookup cap (`rate_capped`). Your app stayed online—try again once your quota resets.',
      rate_limited:
        `Too many store scans in a short window (\`rate_limited\`). Wait ${retryAfterSeconds ?? 15} seconds before scanning again.`,
      merchant_not_found:
        `We couldn’t find "${merchant}" in the verified store registry (\`merchant_not_found\`). Domains are never guessed—double-check the exact domain like ulta.com or paulaschoice.com.`,
    };

    const highlightsMap: Record<Exclude<DealsHonestState, 'ok'>, string[]> = {
      rate_capped: [
        'Honest state surfaced cleanly without crashing',
        'No fake or expired promo codes were generated as filler',
      ],
      rate_limited: [
        'Temporary burst limit hit on SimplyCodes MCP',
        'Wait a few seconds and tap Scan Store & Codes again',
      ],
      merchant_not_found: [
        'No exact domain or full brand match found',
        'Try checking an authorized multi-brand retailer like ulta.com, sephora.com, or dermstore.com',
      ],
    };

    return {
      honestState,
      ...(typeof retryAfterSeconds === 'number' ? { retryAfterSeconds } : {}),
      stateNotice: noticeMap[honestState],
      dataSource,
      merchantQuery: merchant,
      resolvedMerchantName: merchant,
      resolvedMerchantDomain: merchant.includes('.') ? merchant : null,
      subtotal,
      storeScan: {
        merchantName: merchant,
        domain: merchant.includes('.') ? merchant : null,
        scanStatus: honestState,
        scanLabel: stateLabelMap[honestState],
        lastScannedAt: new Date().toISOString(),
        trustHighlights: highlightsMap[honestState],
        checkoutNotes:
          honestState === 'merchant_not_found'
            ? 'Check spelling or try an authorized retailer domain.'
            : 'No checkout codes loaded while throttled.',
        activeVerifiedCount: 0,
        totalTrackedCodes: 0,
        medianSuccessRate: null,
      },
      offers: [],
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.dealsMcpUrl,
        scope: 'promo_codes',
        toolUsed: toolsUsed.join(' + '),
        toolsUsed,
        isSamplePreview: dataSource === 'sample_preview',
        notice: noticeMap[honestState],
      },
    };
  }

  private extractMerchantInfo(
    payload: Record<string, unknown>,
    fallbackMerchant: string,
  ): { name: string | null; domain: string | null } {
    const raw = payload.merchant;
    if (raw && typeof raw === 'object') {
      const m = raw as Record<string, unknown>;
      const name = typeof m.name === 'string' && m.name.trim() ? m.name.trim() : null;
      const slug = typeof m.slug === 'string' && m.slug.trim() ? m.slug.trim() : null;
      let domainHost: string | null = slug;
      if (!domainHost && typeof m.domain === 'string' && m.domain.trim()) {
        try {
          domainHost = new URL(m.domain).hostname.replace(/^www\./, '');
        } catch {
          domainHost = m.domain.trim();
        }
      }
      return { name, domain: domainHost };
    }
    const name =
      typeof payload.merchant_name === 'string' && payload.merchant_name.trim()
        ? payload.merchant_name.trim()
        : typeof raw === 'string' && raw.trim()
          ? raw.trim()
          : null;
    const domain =
      typeof payload.merchant_domain === 'string' && payload.merchant_domain.trim()
        ? payload.merchant_domain.trim()
        : typeof payload.domain === 'string' && payload.domain.trim()
          ? payload.domain.trim()
          : fallbackMerchant.includes('.')
            ? fallbackMerchant
            : null;
    return { name, domain };
  }

  private async lookupViaLiveMcp(merchant: string, subtotal: number | null): Promise<DealsLookupResponse> {
    const [codesRes, checkoutRes, verificationRes] = await Promise.all([
      this.mcpClient
        .callTool('promo_codes', ['get_merchant_codes'], { merchant, limit: 10 })
        .catch(() => null),
      this.mcpClient
        .callTool('promo_codes', ['axioms_resolve_checkout'], { merchant, limit: 5 })
        .catch(() => null),
      this.mcpClient
        .callTool('promo_codes', ['get_merchant_verification'], { merchant })
        .catch(() => null),
    ]);

    const toolsUsed = [
      codesRes?.toolUsed,
      checkoutRes?.toolUsed,
      verificationRes?.toolUsed,
    ].filter((t): t is string => Boolean(t));

    if (!codesRes && !checkoutRes && !verificationRes) {
      return this.buildHonestStateDealsResponse(
        'rate_limited',
        merchant,
        subtotal,
        'live_mcp',
        ['get_merchant_codes', 'axioms_resolve_checkout', 'get_merchant_verification'],
      );
    }

    const firstHonestIssue =
      codesRes?.honestIssue || checkoutRes?.honestIssue || verificationRes?.honestIssue;
    if (firstHonestIssue) {
      return this.buildHonestStateDealsResponse(
        firstHonestIssue,
        merchant,
        subtotal,
        'live_mcp',
        toolsUsed,
        codesRes?.retryAfterSeconds ??
          checkoutRes?.retryAfterSeconds ??
          verificationRes?.retryAfterSeconds,
      );
    }

    const codesPayload = (codesRes && typeof codesRes.content === 'object' && codesRes.content !== null
      ? codesRes.content
      : {}) as Record<string, unknown>;
    const checkoutRoot = (checkoutRes && typeof checkoutRes.content === 'object' && checkoutRes.content !== null
      ? checkoutRes.content
      : {}) as Record<string, unknown>;
    const checkoutPayload = (checkoutRoot.simplycodes && typeof checkoutRoot.simplycodes === 'object'
      ? checkoutRoot.simplycodes
      : checkoutRoot) as Record<string, unknown>;
    const scanPayload = (verificationRes && typeof verificationRes.content === 'object' && verificationRes.content !== null
      ? verificationRes.content
      : {}) as Record<string, unknown>;

    const checkoutLink = this.safeHttpUrl(checkoutRoot.checkout_link);

    const rawOffers = Array.isArray(checkoutPayload.offers)
      ? checkoutPayload.offers
      : Array.isArray(codesPayload.offers)
        ? codesPayload.offers
        : Array.isArray(codesPayload.codes)
          ? codesPayload.codes
          : Array.isArray(codesPayload.deals)
            ? codesPayload.deals
            : [];

    const mapped = rawOffers.map((item, idx) => {
      const rec = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
      const statusRaw = String(rec.verification_status || rec.status || '').toLowerCase();
      const confidence = typeof rec.confidence === 'number' ? rec.confidence : null;
      const verificationStatus: VerifiedDealOffer['verificationStatus'] =
        rec.verified === true || statusRaw.includes('verif') || statusRaw === 'green'
          ? 'verified'
          : statusRaw === 'yellow' ||
              statusRaw.includes('comm') ||
              statusRaw.includes('test') ||
              (confidence !== null && confidence >= 0.5)
            ? 'community_tested'
            : 'unverified';

      const rawRate =
        typeof rec.success_rate === 'number'
          ? rec.success_rate
          : typeof rec.successRate === 'number'
            ? rec.successRate
            : null;
      const normalizedRate =
        rawRate === null
          ? null
          : rawRate > 0 && rawRate <= 1
            ? Math.round(rawRate * 100)
            : Math.round(rawRate);

      const attempts = typeof rec.attempts === 'number' ? rec.attempts : null;
      const tests = typeof rec.checkout_tests === 'number' ? rec.checkout_tests : null;
      const offerType = typeof rec.offer_type === 'string' ? rec.offer_type : null;
      const fallbackDesc = [
        offerType ? `Type: ${offerType}` : '',
        tests !== null ? `${tests} checkout test${tests === 1 ? '' : 's'} recorded` : '',
        attempts !== null && tests === null ? `${attempts} attempts` : '',
        rec.action_kind === 'reveal_code'
          ? 'Reveal code via SimplyCodes link to view full promo string at checkout.'
          : '',
      ]
        .filter(Boolean)
        .join(' · ');

      return {
        id: String(rec.code_ref || rec.id || rec.deal_id || `offer-${idx + 1}`),
        code: typeof rec.code === 'string' && rec.code.trim() ? rec.code.trim() : null,
        title: String(rec.title || rec.summary || rec.offer || 'Merchant Offer'),
        description: String(rec.description || rec.details || fallbackDesc),
        verificationStatus,
        successRate: normalizedRate,
        lastVerifiedAt:
          typeof rec.last_verified_at === 'string'
            ? rec.last_verified_at
            : typeof rec.lastVerifiedAt === 'string'
              ? rec.lastVerifiedAt
              : null,
        minSpend:
          typeof rec.min_spend === 'number'
            ? rec.min_spend
            : typeof rec.minSpend === 'number'
              ? rec.minSpend
              : null,
        channelNotes:
          typeof rec.channel_notes === 'string'
            ? rec.channel_notes
            : typeof rec.restrictions === 'string'
              ? rec.restrictions
              : rec.action_kind === 'reveal_code'
                ? 'Explorer tier reveal link — click Reveal URL to unlock code cleanly'
                : null,
        deal_url: this.safeHttpUrl(rec.deal_url) || (idx === 0 ? checkoutLink : null),
        store_url: this.safeHttpUrl(rec.store_url),
        reveal_url: this.safeHttpUrl(rec.reveal_url),
      };
    });

    if (mapped.length === 0 && scanPayload.found === false) {
      return this.buildHonestStateDealsResponse(
        'merchant_not_found',
        merchant,
        subtotal,
        'live_mcp',
        toolsUsed,
      );
    }

    const ranked = this.rankOffers(mapped, subtotal);

    const scanMerchant = this.extractMerchantInfo(scanPayload, merchant);
    const codesMerchant = this.extractMerchantInfo(codesPayload, merchant);
    const checkoutMerchant = this.extractMerchantInfo(checkoutPayload, merchant);

    const resolvedName =
      scanMerchant.name || codesMerchant.name || checkoutMerchant.name || merchant;
    const resolvedDomain =
      scanMerchant.domain || codesMerchant.domain || checkoutMerchant.domain;

    const rawVerdict = String(scanPayload.verdict || checkoutPayload.verdict || '').toUpperCase();
    const scanStatus: StoreScanReport['scanStatus'] =
      rawVerdict === 'VERIFIED_OK'
        ? 'verified_store'
        : rawVerdict === 'CONFIDENT_NO' || rawVerdict === 'UNTESTED' || rawVerdict === 'WITHHELD'
          ? 'limited_history'
          : scanPayload.verified === true
            ? 'verified_store'
            : 'limited_history';

    const workingRateRaw =
      typeof scanPayload.working_rate === 'number' ? scanPayload.working_rate : null;
    const workingRatePct =
      workingRateRaw === null
        ? this.computeMedianSuccessRate(ranked)
        : Number((workingRateRaw <= 1 ? workingRateRaw * 100 : workingRateRaw).toFixed(1));

    const testedCount =
      typeof scanPayload.tested_count === 'number' ? scanPayload.tested_count : ranked.length;
    const workingCount =
      typeof scanPayload.working_count === 'number'
        ? scanPayload.working_count
        : ranked.filter((o) => o.verificationStatus === 'verified').length;

    const capsuleText =
      typeof scanPayload.capsule === 'string'
        ? scanPayload.capsule
        : typeof codesPayload.capsule === 'string'
          ? codesPayload.capsule
          : typeof checkoutPayload.capsule === 'string'
            ? checkoutPayload.capsule
            : null;

    const caveats = Array.isArray(scanPayload.caveats)
      ? scanPayload.caveats.map((c) => `Caveat: ${String(c).replace(/_/g, ' ')}`)
      : [];

    const storeScan: StoreScanReport = {
      merchantName: resolvedName,
      domain: resolvedDomain,
      scanStatus,
      scanLabel:
        rawVerdict === 'VERIFIED_OK'
          ? `VERIFIED_OK · ${workingCount} Active Offer${workingCount === 1 ? '' : 's'} Found`
          : rawVerdict
            ? `${rawVerdict} · Store Checked via SimplyCodes`
            : ranked.length > 0
              ? 'Store Scanned via SimplyCodes'
              : 'Limited Store History',
      lastScannedAt: String(scanPayload.last_verified_at || new Date().toISOString()),
      trustHighlights: [
        ...(capsuleText ? [capsuleText] : ['Live store scan completed via get_merchant_verification']),
        ...caveats.slice(0, 2),
      ],
      checkoutNotes:
        'Reveal and merchant links preserve exact SimplyCodes attribution parameters cleanly.',
      activeVerifiedCount: workingCount,
      totalTrackedCodes: testedCount,
      medianSuccessRate: workingRatePct,
    };

    return {
      honestState: 'ok',
      dataSource: 'live_mcp',
      merchantQuery: merchant,
      resolvedMerchantName: resolvedName,
      resolvedMerchantDomain: resolvedDomain,
      subtotal,
      storeScan,
      offers: ranked,
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.dealsMcpUrl,
        scope: 'promo_codes',
        toolUsed: toolsUsed.join(' + '),
        toolsUsed,
        isSamplePreview: false,
      },
    };
  }

  private lookupViaSampleAdapter(merchant: string, subtotal: number | null): DealsLookupResponse {
    const normalized = merchant.toLowerCase();
    const toolsUsed = [
      'get_merchant_codes',
      'axioms_resolve_checkout',
      'get_merchant_verification',
    ];

    if (normalized === 'ratecap-test.com' || normalized === 'rate_capped') {
      const resp = this.buildHonestStateDealsResponse(
        'rate_capped',
        merchant,
        subtotal,
        'sample_preview',
        toolsUsed,
      );
      this.apiLogger.append({
        eventType: 'mcp_tool_read',
        toolName: toolsUsed.join(' + '),
        scope: 'promo_codes',
        dataSource: 'sample_preview',
        summary: `Store scan surfaced honest state: rate_capped (${merchant})`,
        readData: { merchant, honestState: 'rate_capped' },
      });
      return resp;
    }

    if (normalized === 'ratelimit-test.com' || normalized === 'rate_limited') {
      const resp = this.buildHonestStateDealsResponse(
        'rate_limited',
        merchant,
        subtotal,
        'sample_preview',
        toolsUsed,
        15,
      );
      this.apiLogger.append({
        eventType: 'mcp_tool_read',
        toolName: toolsUsed.join(' + '),
        scope: 'promo_codes',
        dataSource: 'sample_preview',
        summary: `Store scan surfaced honest state: rate_limited (${merchant})`,
        readData: { merchant, honestState: 'rate_limited', retryAfterSeconds: 15 },
      });
      return resp;
    }

    const match = SAMPLE_DEALS_CATALOG.find(
      (entry) =>
        entry.exactDomains.includes(normalized) || entry.exactBrandNames.includes(normalized),
    );

    if (!match) {
      const resp = this.buildHonestStateDealsResponse(
        'merchant_not_found',
        merchant,
        subtotal,
        'sample_preview',
        toolsUsed,
      );

      this.apiLogger.append({
        eventType: 'mcp_tool_read',
        toolName: toolsUsed.join(' + '),
        scope: 'promo_codes',
        dataSource: 'sample_preview',
        summary: `Store scan surfaced honest state: merchant_not_found (${merchant})`,
        readData: {
          merchant,
          subtotal,
          honestState: 'merchant_not_found',
          offerCount: 0,
        },
      });

      return resp;
    }

    const withLedger = match.offers.map((offer) => {
      const ledgerKey = `${match.canonicalDomain}::${offer.id}`;
      const feedback =
        this.feedbackLedger.get(ledgerKey) ||
        this.feedbackLedger.get(`${merchant.toLowerCase()}::${offer.id}`);
      return {
        ...offer,
        feedbackSummary: feedback ? { ...feedback } : undefined,
      };
    });

    const ranked = this.rankOffers(withLedger, subtotal);
    const storeScan: StoreScanReport = {
      ...match.storeScan,
      activeVerifiedCount: ranked.filter((o) => o.verificationStatus === 'verified').length,
      totalTrackedCodes: ranked.length,
      medianSuccessRate: this.computeMedianSuccessRate(ranked),
    };

    this.apiLogger.append({
      eventType: 'mcp_tool_read',
      toolName: toolsUsed.join(' + '),
      scope: 'promo_codes',
      dataSource: 'sample_preview',
      summary: `Scanned ${match.canonicalDomain} (${storeScan.scanStatus}) -> ${ranked.length} offers`,
      readData: {
        merchant: match.canonicalDomain,
        subtotal,
        honestState: 'ok',
        scanStatus: storeScan.scanStatus,
        activeVerifiedCount: storeScan.activeVerifiedCount,
        medianSuccessRate: storeScan.medianSuccessRate,
        codesReturned: ranked.map((o) => o.code || '(auto-offer)'),
      },
    });

    return {
      honestState: 'ok',
      dataSource: 'sample_preview',
      merchantQuery: merchant,
      resolvedMerchantName: match.displayName,
      resolvedMerchantDomain: match.canonicalDomain,
      subtotal,
      storeScan,
      offers: ranked,
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.dealsMcpUrl,
        scope: 'promo_codes',
        toolUsed: toolsUsed.join(' + '),
        toolsUsed,
        isSamplePreview: true,
        notice: 'Sample preview mode active.',
      },
    };
  }
}

@Controller('api/deals')
export class DealsController {
  constructor(
    @Inject(DealsService)
    private readonly dealsService: DealsService,
  ) {}

  @Get()
  async getDeals(
    @Query(
      new ValidationPipe({
        expectedType: DealsQueryDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    query: DealsQueryDto,
  ): Promise<DealsLookupResponse> {
    return this.dealsService.lookupDeals(query);
  }

  @Post('outcome')
  async reportOutcome(
    @Body(
      new ValidationPipe({
        expectedType: DealOutcomeDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: DealOutcomeDto,
  ): Promise<DealOutcomeResponse> {
    return this.dealsService.reportOutcome(dto);
  }
}

@Module({
  imports: [McpClientModule],
  controllers: [DealsController],
  providers: [DealsService],
})
export class DealsModule {}
