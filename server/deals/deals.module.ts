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
import { McpClientModule, McpClientService } from '../mcp/mcp-client.module.ts';
import { DealsQueryDto } from './dto/deals-query.dto.ts';
import { DealOutcome, DealOutcomeDto } from './dto/deal-outcome.dto.ts';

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

interface SampleMerchantCatalog {
  exactDomains: string[];
  exactBrandNames: string[];
  displayName: string;
  canonicalDomain: string;
  offers: Array<Omit<VerifiedDealOffer, 'appliesToSubtotal' | 'amountNeededForMinSpend'>>;
}

const SAMPLE_DEALS_CATALOG: SampleMerchantCatalog[] = [
  {
    exactDomains: ['paulaschoice.com', 'www.paulaschoice.com'],
    exactBrandNames: ["paula's choice", 'paulas choice'],
    displayName: "Paula's Choice",
    canonicalDomain: 'paulaschoice.com',
    offers: [
      {
        id: 'pc-verified-20',
        code: 'ROUTINE20',
        title: '20% Off Orders $65+',
        description: 'Sitewide verified promo on full-size exfoliants, boosters, and barrier moisturizers.',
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
        description: 'Automatic cart threshold shipping offer with no code required at checkout.',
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
    offers: [
      {
        id: 'ds-skin-15',
        code: 'SKIN15',
        title: '15% Off Select Dermatologist Skincare',
        description: 'Verified on participating clinical barrier & hydrating brands.',
        verificationStatus: 'verified',
        successRate: 91,
        lastVerifiedAt: '2026-12-06T10:05:00Z',
        minSpend: null,
        channelNotes: 'Online checkout · Brand exclusions apply (check cart)',
        deal_url: 'https://simplycodes.com/store/dermstore.com#deal-ds-skin-15',
        store_url: 'https://www.dermstore.com',
        reveal_url: 'https://simplycodes.com/store/dermstore.com?reveal=SKIN15',
      },
      {
        id: 'ds-bundle-20',
        code: 'SAVE20',
        title: '20% Off Orders $120+',
        description: 'Tiered basket discount tested across multi-step routines.',
        verificationStatus: 'community_tested',
        successRate: 83,
        lastVerifiedAt: '2026-12-05T14:20:00Z',
        minSpend: 120,
        channelNotes: 'Direct web checkout · Excludes SkinCeuticals',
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
    offers: [
      {
        id: 'ulta-350',
        code: '904622',
        title: '$3.50 Off Qualifying Purchase of $15+',
        description: 'Classic non-prestige skincare and drugstore barrier staples discount.',
        verificationStatus: 'verified',
        successRate: 96,
        lastVerifiedAt: '2026-12-06T11:10:00Z',
        minSpend: 15,
        channelNotes: 'Valid on CeraVe, La Roche-Posay & mass skincare · Excludes prestige',
        deal_url: 'https://simplycodes.com/store/ulta.com#deal-ulta-350',
        store_url: 'https://www.ulta.com',
        reveal_url: 'https://simplycodes.com/store/ulta.com?reveal=904622',
      },
      {
        id: 'ulta-app-10',
        code: 'APP10',
        title: '10% Off Pickup Orders',
        description: 'Buy-online-pick-up-in-store promo verified for Ulta Rewards members.',
        verificationStatus: 'community_tested',
        successRate: 74,
        lastVerifiedAt: '2026-12-03T19:00:00Z',
        minSpend: 40,
        channelNotes: 'BOPIS / App checkout only',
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
    offers: [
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
    ],
  },
  {
    exactDomains: ['laroche-posay.us', 'www.laroche-posay.us', 'laroche-posay.com'],
    exactBrandNames: ['la roche-posay', 'la roche posay'],
    displayName: 'La Roche-Posay',
    canonicalDomain: 'laroche-posay.us',
    offers: [
      {
        id: 'lrp-15-welcome',
        code: 'LRP15',
        title: '15% Off Direct Storefront Orders $45+',
        description: 'Verified code on Cicaplast, Toleriane, and Anthelios lines.',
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
    offers: [
      {
        id: 'cerave-retail-note',
        code: null,
        title: 'Direct Coupons Primarily Redeemed via Retail Partners',
        description: 'CeraVe sells primarily through authorized retail partners (such as ulta.com, target.com, and walgreens.com) rather than direct cart checkout.',
        verificationStatus: 'verified',
        successRate: null,
        lastVerifiedAt: '2026-12-06T06:00:00Z',
        minSpend: null,
        channelNotes: 'Check exact authorized retailer domain (e.g., ulta.com) for checkout codes',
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
    offers: [
      {
        id: 'to-ship-25',
        code: null,
        title: 'Free Shipping on Orders $25+',
        description: 'Standard direct-to-consumer shipping threshold on The Ordinary online storefront.',
        verificationStatus: 'verified',
        successRate: 97,
        lastVerifiedAt: '2026-12-06T09:45:00Z',
        minSpend: 25,
        channelNotes: 'Auto-applied at checkout · Note: DECIEM rarely issues year-round stackable promo codes outside November Slowvember',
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
      await this.mcpClient.callTool(
        'promo_codes',
        ['report_code_outcome', 'report_deal_outcome', 'submit_outcome', 'axioms.report_checkout'],
        {
          merchant: cleanedMerchant,
          deal_id: dto.dealId,
          code: dto.code,
          outcome: dto.outcome,
          subtotal: dto.subtotal,
          notes: dto.notes,
        },
      );

      return {
        recorded: true,
        dataSource: 'live_mcp',
        merchant: cleanedMerchant,
        dealId: dto.dealId,
        outcome: dto.outcome,
        message: `Checkout outcome ("${dto.outcome}") relayed to SimplyCodes Verified Deals MCP.`,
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

    return {
      recorded: true,
      dataSource: 'sample_preview',
      merchant: cleanedMerchant,
      dealId: dto.dealId,
      outcome: dto.outcome,
      message: `Checkout feedback ("${dto.outcome}") recorded in sample preview session.`,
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
          'Enter an exact merchant domain (e.g., paulaschoice.com) or full brand name (e.g., Paula\'s Choice). Domains are never guessed from short fragments.',
      });
    }

    // Strip protocol/path if user pasted a full URL so exact domain remains intact
    let normalized = trimmed.replace(/^https?:\/\//i, '').split('/')[0].trim();
    if (!normalized) {
      normalized = trimmed;
    }

    if (AMBIGUOUS_MERCHANT_TOKENS.has(normalized.toLowerCase())) {
      throw new BadRequestException({
        code: 'AMBIGUOUS_MERCHANT_INPUT',
        message:
          'Please enter a specific merchant domain (like dermstore.com or ulta.com) or full brand name rather than a generic category term.',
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

  private rankOffers(offers: VerifiedDealOffer[], subtotal: number | null): VerifiedDealOffer[] {
    const withSubtotal = offers.map((offer) => {
      if (subtotal === null || offer.minSpend === null) {
        return {
          ...offer,
          appliesToSubtotal: offer.minSpend === null ? true : null,
          amountNeededForMinSpend: null,
        };
      }
      const meets = subtotal >= offer.minSpend;
      return {
        ...offer,
        appliesToSubtotal: meets,
        amountNeededForMinSpend: meets ? 0 : Number((offer.minSpend - subtotal).toFixed(2)),
      };
    });

    const statusWeight = (status: VerifiedDealOffer['verificationStatus']): number => {
      if (status === 'verified') return 3;
      if (status === 'community_tested') return 2;
      return 1;
    };

    return withSubtotal.sort((a, b) => {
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

  private async lookupViaLiveMcp(merchant: string, subtotal: number | null): Promise<DealsLookupResponse> {
    const callResult = await this.mcpClient.callTool(
      'promo_codes',
      ['get_merchant_codes', 'axioms.resolve_checkout', 'search_deals', 'list_merchant_offers'],
      {
        merchant,
        domain: merchant.includes('.') ? merchant : undefined,
        subtotal: subtotal ?? undefined,
      },
    );

    const payload = (typeof callResult.content === 'object' && callResult.content !== null
      ? callResult.content
      : {}) as Record<string, unknown>;

    const rawOffers = Array.isArray(payload.offers)
      ? payload.offers
      : Array.isArray(payload.codes)
        ? payload.codes
        : Array.isArray(payload.deals)
          ? payload.deals
          : [];

    const mapped: VerifiedDealOffer[] = rawOffers.map((item, idx) => {
      const rec = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
      const statusRaw = String(rec.verification_status || rec.status || '').toLowerCase();
      const verificationStatus: VerifiedDealOffer['verificationStatus'] =
        statusRaw.includes('verif') || rec.verified === true
          ? 'verified'
          : statusRaw.includes('comm') || statusRaw.includes('test')
            ? 'community_tested'
            : 'unverified';

      return {
        id: String(rec.id || rec.deal_id || `offer-${idx + 1}`),
        code: typeof rec.code === 'string' && rec.code.trim() ? rec.code.trim() : null,
        title: String(rec.title || rec.summary || rec.offer || 'Merchant Offer'),
        description: String(rec.description || rec.details || ''),
        verificationStatus,
        successRate: typeof rec.success_rate === 'number'
          ? rec.success_rate
          : typeof rec.successRate === 'number'
            ? rec.successRate
            : null,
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
              : null,
        // Preserve returned URLs strictly unchanged (only validating safe http/https scheme)
        deal_url: this.safeHttpUrl(rec.deal_url),
        store_url: this.safeHttpUrl(rec.store_url),
        reveal_url: this.safeHttpUrl(rec.reveal_url),
        appliesToSubtotal: null,
        amountNeededForMinSpend: null,
      };
    });

    return {
      dataSource: 'live_mcp',
      merchantQuery: merchant,
      resolvedMerchantName: String(payload.merchant_name || payload.merchant || merchant),
      resolvedMerchantDomain:
        typeof payload.merchant_domain === 'string'
          ? payload.merchant_domain
          : merchant.includes('.')
            ? merchant
            : null,
      subtotal,
      offers: this.rankOffers(mapped, subtotal),
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.dealsMcpUrl,
        scope: 'promo_codes',
        toolUsed: callResult.toolUsed,
        isSamplePreview: false,
      },
    };
  }

  private lookupViaSampleAdapter(merchant: string, subtotal: number | null): DealsLookupResponse {
    const normalized = merchant.toLowerCase();

    // Exact domain or exact full brand name match ONLY — never guess domains!
    const match = SAMPLE_DEALS_CATALOG.find(
      (entry) =>
        entry.exactDomains.includes(normalized) ||
        entry.exactBrandNames.includes(normalized),
    );

    if (!match) {
      return {
        dataSource: 'sample_preview',
        merchantQuery: merchant,
        resolvedMerchantName: merchant,
        resolvedMerchantDomain: merchant.includes('.') ? merchant : null,
        subtotal,
        offers: [],
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.dealsMcpUrl,
          scope: 'promo_codes',
          toolUsed: 'sample_preview_adapter',
          isSamplePreview: true,
          notice:
            'No exact merchant match in local sample preview catalog. Domains are never guessed. Try paulaschoice.com, dermstore.com, ulta.com, sephora.com, laroche-posay.us, cerave.com, or theordinary.com—or connect live SimplyCodes MCP.',
        },
      };
    }

    const hydratedOffers: VerifiedDealOffer[] = match.offers.map((offer) => {
      const ledgerKey = `${match.canonicalDomain}::${offer.id}`;
      const feedback = this.feedbackLedger.get(ledgerKey) || this.feedbackLedger.get(`${merchant.toLowerCase()}::${offer.id}`);
      return {
        ...offer,
        appliesToSubtotal: null,
        amountNeededForMinSpend: null,
        feedbackSummary: feedback ? { ...feedback } : undefined,
      };
    });

    return {
      dataSource: 'sample_preview',
      merchantQuery: merchant,
      resolvedMerchantName: match.displayName,
      resolvedMerchantDomain: match.canonicalDomain,
      subtotal,
      offers: this.rankOffers(hydratedOffers, subtotal),
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.dealsMcpUrl,
        scope: 'promo_codes',
        toolUsed: 'sample_preview_adapter',
        isSamplePreview: true,
        notice: 'Sample preview mode active (AXIOMS_API_KEY / OAuth not configured).',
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
