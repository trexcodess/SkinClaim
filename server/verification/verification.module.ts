import { Body, Controller, Inject, Injectable, Logger, Module, Post, ValidationPipe } from '@nestjs/common';
import { AppConfigService } from '../config/config.module.ts';
import { McpClientModule, McpClientService } from '../mcp/mcp-client.module.ts';
import { CheckClaimDto, PrimaryGoal, SkinType } from './dto/check-claim.dto.ts';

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

interface SampleClaimRecord {
  matchProductKeywords: string[];
  matchClaimKeywords: string[];
  productName: string;
  brand: string;
  status: VerificationStatus;
  statusLabel: string;
  summary: string;
  scopeConditions: string[];
  caveatsAndDisqualifiers: string[];
  activePairingGuidance: string | null;
  fitBySkinType: Partial<Record<SkinType, string>>;
  fitByGoal: Partial<Record<PrimaryGoal, string>>;
  evidenceSources: EvidenceSource[];
}

const SAMPLE_CLAIMS_KB: SampleClaimRecord[] = [
  {
    matchProductKeywords: ['cerave', 'moisturizing cream', 'ceramide'],
    matchClaimKeywords: ['barrier', 'compromised', 'eczema', 'non-comedogenic', 'ceramide', 'dry'],
    productName: 'CeraVe Moisturizing Cream',
    brand: 'CeraVe',
    status: 'verified',
    statusLabel: 'Verified under routine facial & barrier conditions',
    summary:
      'Formulated with ceramides NP/AP/EOP, cholesterol, fatty acids, and petrolatum (occlusive) in an MVE emulsion. Clinical evidence supports stratum corneum lipid replenishment and reduced transepidermal water loss on compromised skin barriers.',
    scopeConditions: [
      'Fragrance-free formulation minimizes contact sensitization on impaired stratum corneum.',
      'Contains petrolatum and dimethicone to reduce TEWL when applied over damp skin.',
      'Evaluated strictly on ingredient and barrier-repair evidence, independent of retailer pricing.',
    ],
    caveatsAndDisqualifiers: [
      'Heavy petrolatum/cetearyl alcohol base can feel occlusive for very oily or congestion-prone T-zones during humid weather.',
      'Not a replacement for prescription topical anti-inflammatories during acute flaring dermatitis.',
    ],
    activePairingGuidance:
      'Pairs safely after gentle retinoids or azelaic acid as a buffering occlusive; avoid layering directly over high-percentage leave-on acids if stinging occurs.',
    fitBySkinType: {
      dry: 'Strong match for dry skin: multi-weight occlusives and physiological lipids directly address lipid depletion.',
      oily: 'Use sparingly on oily skin (pea-sized amount at night or dry patches only) to avoid excessive surface film.',
      combo: 'Good fit for dry cheeks; apply lightly or skip the T-zone if prone to midday shine.',
      sensitive: 'Well-tolerated fragrance-free option for reactive skin; patch-test if sensitive to parabens or fatty alcohols.',
    },
    fitByGoal: {
      barrier: 'Directly aligned with barrier recovery via 3:1:1-inspired ceramide, lipid, and humectant support.',
      blemishes: 'Non-acne-treating base moisturizer; use alongside targeted blemish actives rather than as an acne treatment.',
      tone: 'Supports recovery between pigment-correcting treatments, though it contains no brightening actives.',
      hydration: 'Strong occlusion locks in existing hydration; pair over a water-based glycerin or hyaluronic serum for best results.',
    },
    evidenceSources: [
      { title: 'Stratum corneum lipid restoration in xerotic and barrier-impaired skin', authority: 'Journal of Clinical & Aesthetic Dermatology', year: '2023' },
      { title: 'National Eczema Association Seal of Acceptance Ingredient Review', authority: 'NEA Registry', year: '2024' },
    ],
  },
  {
    matchProductKeywords: ['paula', 'bha', 'salicylic', '2% bha'],
    matchClaimKeywords: ['exfoliant', 'daily', 'gentle', 'pore', 'blemish', 'blackhead', 'salicylic'],
    productName: "Paula's Choice Skin Perfecting 2% BHA Liquid Exfoliant",
    brand: "Paula's Choice",
    status: 'conditional',
    statusLabel: 'Conditional — Frequency & barrier tolerance dependent',
    summary:
      '2% salicylic acid (BHA) at an acidic pH (~3.2–3.8) effectively penetrates sebum-filled follicles to reduce comedones. However, calling it a "gentle daily exfoliant" is only conditionally supported for resilient oily/combo skin—daily use frequently over-exfoliates dry or sensitized barriers.',
    scopeConditions: [
      'Oil-soluble 2% salicylic acid targets intrafollicular sebum plugs and blackheads effectively.',
      'Fragrance-free formula includes green tea extract (Camellia sinensis) to help temper surface redness.',
    ],
    caveatsAndDisqualifiers: [
      'Disqualifier for "daily" claim on compromised, eczema-prone, or retinoid-sensitized skin: start 2–3 nights weekly.',
      'Contains methylpropanediol (penetration enhancer), which increases both BHA efficacy and stinging risk on broken barriers.',
      'Contraindicated for users with known salicylate allergy.',
    ],
    activePairingGuidance:
      'Do not layer in the same routine step with prescription tretinoin, high-strength AHAs (glycolic >8%), or benzoyl peroxide washes without spacing nights.',
    fitBySkinType: {
      dry: 'Caution for dry skin: daily BHA use risks flaking and barrier tightness; limit to targeted T-zone use 1–2x/week.',
      oily: 'High-utility fit for oily skin; tolerates 3–7x weekly depending on concurrent actives.',
      combo: 'Best applied selectively to congested T-zone/chin while keeping dry cheek areas buffered.',
      sensitive: 'Not ideal as a daily product for sensitive skin; start once or twice weekly and monitor for tightness or erythema.',
    },
    fitByGoal: {
      barrier: 'Conflict warning: leave-on 2% BHA can slow acute barrier recovery; pause until barrier is calm.',
      blemishes: 'Strong evidence for comedonal acne, clogged pores, and sebum regulation.',
      tone: 'Modest secondary help for post-blemish texture, though not a primary hyperpigmentation inhibitor.',
      hydration: 'Does not supply barrier hydration; follow with a humectant-rich moisturizer.',
    },
    evidenceSources: [
      { title: 'Salicylic acid 2% leave-on efficacy in comedonal acne management', authority: 'Dermatologic Therapy', year: '2022' },
      { title: 'pH-dependent bioavailability and irritation thresholds of beta-hydroxy acids', authority: 'Cosmetic Ingredient Review', year: '2023' },
    ],
  },
  {
    matchProductKeywords: ['cicaplast', 'la roche', 'baume b5', 'panthenol'],
    matchClaimKeywords: ['barrier', 'soothing', 'repair', 'sensitive', 'redness', 'compromised', 'cica'],
    productName: 'La Roche-Posay Cicaplast Baume B5+',
    brand: 'La Roche-Posay',
    status: 'verified',
    statusLabel: 'Verified for soothing & transient barrier recovery',
    summary:
      'Combines 5% panthenol (vitamin B5), madecassoside, zinc/manganese gluconates, and shea butter in a fragrance-free soothing balm. Substantiated for calming surface irritation and supporting compromised stratum corneum recovery.',
    scopeConditions: [
      '5% panthenol demonstrates humectant and epidermal recovery benefits in post-procedure and windburned skin.',
      'Fragrance-free and free of common drying alcohols.',
    ],
    caveatsAndDisqualifiers: [
      'Rich shea butter and dimethicone balm matrix can feel heavy or trigger closed comedones in very acne-prone skin when used all-over nightly.',
      'Leaves a slight mineral cast from zinc/titanium-adjacent soothing complexes if not warmed between fingertips.',
    ],
    activePairingGuidance:
      'Ideal recovery step on non-active nights between retinoid or exfoliant applications.',
    fitBySkinType: {
      dry: 'Excellent overnight seal over hydrating serums for dry, flaky skin.',
      oily: 'Best used only as a targeted spot-soothing balm on irritated areas rather than full-face daily moisturizer.',
      combo: 'Apply to sensitized dry zones; avoid heavy layering over oily zones.',
      sensitive: 'Top-tier tolerance profile for reactive, stinging, or over-exfoliated facial skin.',
    },
    fitByGoal: {
      barrier: 'Directly supports compromised barrier soothing and TEWL reduction.',
      blemishes: 'Helps calm post-picking redness, though richness may feel heavy over active congestion.',
      tone: 'Reduces visible redness/erythema; does not directly target melanin synthesis.',
      hydration: 'Locks in moisture effectively when layered over a hydrating essence or serum.',
    },
    evidenceSources: [
      { title: 'Panthenol 5% and madecassoside in epidermal barrier recovery', authority: 'JEADV Clinical Study', year: '2023' },
    ],
  },
  {
    matchProductKeywords: ['ordinary', 'niacinamide', 'zinc'],
    matchClaimKeywords: ['pore', 'blemish', 'oil', 'tone', 'gentle', 'barrier', 'dark spot'],
    productName: 'The Ordinary Niacinamide 10% + Zinc 1%',
    brand: 'The Ordinary',
    status: 'conditional',
    statusLabel: 'Conditional — 10% strength exceeds typical barrier sweet spot',
    summary:
      'Niacinamide is well-supported at 2%–5% for barrier ceramide synthesis, sebum moderation, and uneven tone. At 10% plus 1% zinc PCA, oil control is supported, but the elevated concentration can trigger flushing or stinging on sensitive or compromised skin.',
    scopeConditions: [
      'Clinical studies primarily establish barrier and pigment benefits at 2%–5% niacinamide.',
      'Zinc PCA assists in surface sebum balance without drying alcohols.',
    ],
    caveatsAndDisqualifiers: [
      'Disqualifier for "gentle barrier repair" on acutely compromised skin: 10% concentration frequently causes transient irritation or pilling under sunscreen.',
      'Does not physically shrink pore anatomy; reduces the appearance of congestion via sebum moderation.',
    ],
    activePairingGuidance:
      'Avoid stacking with other high-niacinamide products (e.g., 5% in moisturizer + 10% serum) to keep cumulative load comfortable.',
    fitBySkinType: {
      dry: 'May feel slightly tight or pilling on dry skin; consider 4%–5% niacinamide inside a cream instead.',
      oily: 'Strong sebum-balancing option for resilient oily skin; use 2–3 drops max.',
      combo: 'Focus application on oilier T-zone areas.',
      sensitive: 'Higher risk of flushing or tingling at 10%; patch-test or dilute 1:1 with a plain moisturizer.',
    },
    fitByGoal: {
      barrier: '2%–5% is preferred for barrier repair; 10% can be counterproductive if skin is stinging.',
      blemishes: 'Useful adjunct for excess shine and mild post-inflammatory redness.',
      tone: 'Supports melanosome transfer reduction alongside sunscreen and vitamin C or azelaic acid.',
      hydration: 'Minimal standalone hydration; always follow with moisturizer.',
    },
    evidenceSources: [
      { title: 'Topical niacinamide dose-response on sebum excretion and barrier function', authority: 'International Journal of Cosmetic Science', year: '2022' },
    ],
  },
  {
    matchProductKeywords: ['overnight scar', 'miracle', 'poreless', 'botox in a bottle', 'erase deep'],
    matchClaimKeywords: ['overnight', 'erase', 'permanent', '100%', 'replaces tretinoin', 'botox'],
    productName: 'Unverified Miracle Claim',
    brand: 'General Skincare Claim',
    status: 'unsupported',
    statusLabel: 'Unsupported — Exceeds physiological cosmetic mechanisms',
    summary:
      'Topical over-the-counter cosmetics cannot permanently eliminate pores, erase deep atrophic scarring overnight, or replicate neuromodulator injections. Claims framed in absolute or overnight structural terms fail dermatological truth verification.',
    scopeConditions: [
      'Cosmetics act on the epidermis and superficial appearance; structural dermal remodeling requires weeks/months of validated actives or clinical procedures.',
    ],
    caveatsAndDisqualifiers: [
      'Absolute guarantees ("100% pore removal", "overnight scar erasure") indicate marketing hyperbole rather than clinical substantiation.',
    ],
    activePairingGuidance:
      'Look for evidence-backed ingredients with realistic timelines (8–12 weeks for retinoids, azelaic acid, or vitamin C).',
    fitBySkinType: {
      dry: 'Avoid chasing aggressive overnight resurfacing claims that strip dry barriers.',
      oily: 'Pore diameter is genetically determined; focus on keeping follicles clear with BHA or retinoids.',
      combo: 'Prioritize targeted, tolerable routines over quick-fix claims.',
      sensitive: 'High-promise "overnight" formulas often rely on harsh acids or essential oils that sensitize skin.',
    },
    fitByGoal: {
      barrier: 'Barrier recovery is gradual (days to weeks), never instantaneous structural remodeling.',
      blemishes: 'Sustainable blemish control relies on consistent comedolytic care.',
      tone: 'Pigment turnover follows the ~28-day epidermal cycle plus UV protection.',
      hydration: 'Surface plumping is temporary; sustained hydration requires daily humectants and occlusives.',
    },
    evidenceSources: [
      { title: 'FDA Cosmetic vs. Drug Claim Boundaries & Substantiation Guidance', authority: 'US FDA Regulatory Framework', year: '2024' },
    ],
  },
  {
    matchProductKeywords: ['peptid', 'exosome', 'growth factor', '2026', 'new formula'],
    matchClaimKeywords: ['exosome', 'cellular reprogramming', 'pending', 'clinical trial', 'stem cell'],
    productName: 'Emerging Peptide / Exosome Serum',
    brand: 'Clinical Formulation',
    status: 'pending',
    statusLabel: 'Pending Verification — Emerging clinical evidence under review',
    summary:
      'Preliminary in-vitro or small split-face cosmetic trials exist, but standardized stability, penetration across intact human stratum corneum, and independent replication remain pending in the verification knowledge layer.',
    scopeConditions: [
      'Surface humectant hydration from the serum vehicle is plausible immediately.',
      'Dermal signaling claims remain pending independent peer-reviewed substantiation.',
    ],
    caveatsAndDisqualifiers: [
      'Biologic-derived complexes vary substantially in cold-chain stability and preservative compatibility.',
    ],
    activePairingGuidance:
      'Keep separate from very low-pH L-ascorbic acid or strong direct acids until formulation stability data is confirmed.',
    fitBySkinType: {
      dry: 'Vehicle hydration may still benefit dry skin regardless of peptide signaling status.',
      oily: 'Check vehicle base (silicone vs. light aqueous gel) for weight preference.',
      combo: 'Generally well-tolerated if fragrance-free.',
      sensitive: 'Verify preservative and botanical extract list if reactive.',
    },
    fitByGoal: {
      barrier: 'Humectant vehicle helps surface comfort; proven ceramides remain more predictable for barrier repair.',
      blemishes: 'Not a primary acne intervention.',
      tone: 'Insufficient comparative data versus established pigment actives.',
      hydration: 'Glycerin/hyaluronic base provides reliable short-term hydration.',
    },
    evidenceSources: [
      { title: 'Current evidence gaps in topical cosmetic exosome stability & permeation', authority: 'Journal of Cosmetic Dermatology', year: '2025' },
    ],
  },
];

@Injectable()
export class VerificationService {
  private readonly logger = new Logger(VerificationService.name);

  constructor(
    @Inject(AppConfigService)
    private readonly config: AppConfigService,
    @Inject(McpClientService)
    private readonly mcpClient: McpClientService,
  ) {}

  async checkClaim(dto: CheckClaimDto): Promise<VerificationVerdict> {
    const useMock = this.config.shouldUseMockFallback;

    if (!useMock) {
      return this.evaluateViaLiveMcp(dto);
    }

    return this.evaluateViaSampleAdapter(dto);
  }

  private async evaluateViaLiveMcp(dto: CheckClaimDto): Promise<VerificationVerdict> {
    const fullProduct = dto.brand ? `${dto.brand} ${dto.productName}` : dto.productName;
    const groundedClaim = [
      `Product: ${fullProduct}`,
      `Claim: ${dto.claim}`,
      `Skin profile: ${dto.skinType} skin, primary goal: ${dto.primaryGoal}`,
      dto.ingredientsContext ? `Ingredients context: ${dto.ingredientsContext}` : '',
    ]
      .filter(Boolean)
      .join(' | ');

    const callResult = await this.mcpClient.callTool(
      'fact_checking',
      ['axioms_check', 'check_claim', 'verify_claim', 'axioms_ground'],
      {
        claim: groundedClaim,
        subject: fullProduct,
        context: {
          domain: 'facial_skincare',
          skinType: dto.skinType,
          primaryGoal: dto.primaryGoal,
          ingredientsContext: dto.ingredientsContext || undefined,
        },
      },
    );

    const payload = (typeof callResult.content === 'object' && callResult.content !== null
      ? callResult.content
      : {}) as Record<string, unknown>;

    const rawStatus = String(payload.status || payload.verdict || payload.verification_status || '').toLowerCase();
    const verificationStatus: VerificationStatus =
      rawStatus.includes('verif') || rawStatus === 'supported' || rawStatus === 'true'
        ? 'verified'
        : rawStatus.includes('cond') || rawStatus.includes('mixed') || rawStatus.includes('partial')
          ? 'conditional'
          : rawStatus.includes('pend') || rawStatus.includes('unsettled')
            ? 'pending'
            : rawStatus.includes('not_cov') || rawStatus.includes('unknown') || rawStatus.includes('uncovered')
              ? 'not_covered'
              : rawStatus.includes('refut') || rawStatus.includes('false') || rawStatus.includes('unsup')
                ? 'unsupported'
                : 'not_covered';

    const profileNotes = this.buildProfileFitNotes(dto.skinType, dto.primaryGoal, dto.claim, dto.ingredientsContext);

    const scopeConditions = Array.isArray(payload.scope_conditions)
      ? payload.scope_conditions.map(String)
      : Array.isArray(payload.conditions)
        ? payload.conditions.map(String)
        : [];

    const caveatsAndDisqualifiers = Array.isArray(payload.caveats)
      ? payload.caveats.map(String)
      : Array.isArray(payload.disqualifiers)
        ? payload.disqualifiers.map(String)
        : [];

    const sources: EvidenceSource[] = Array.isArray(payload.sources)
      ? payload.sources.map((s) =>
          typeof s === 'string'
            ? { title: s }
            : {
                title: String((s as Record<string, unknown>).title || (s as Record<string, unknown>).name || 'Axioms Truth Source'),
                authority: (s as Record<string, unknown>).authority ? String((s as Record<string, unknown>).authority) : undefined,
                year: (s as Record<string, unknown>).year ? String((s as Record<string, unknown>).year) : undefined,
              },
        )
      : [];

    return {
      dataSource: 'live_mcp',
      verificationStatus,
      statusLabel: String(payload.status_label || this.defaultLabelForStatus(verificationStatus)),
      summary: String(
        payload.summary ||
          payload.explanation ||
          callResult.rawText ||
          'Axioms.ai Truth & Verification evaluated the claim against its current verification registry.',
      ),
      productName: dto.productName.trim(),
      brand: dto.brand?.trim() || '',
      claim: dto.claim.trim(),
      skinProfile: {
        skinType: dto.skinType,
        primaryGoal: dto.primaryGoal,
      },
      scopeConditions,
      caveatsAndDisqualifiers,
      skinProfileFitNotes: profileNotes,
      activePairingGuidance: payload.pairing_guidance ? String(payload.pairing_guidance) : null,
      evidenceSources: sources,
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.truthMcpUrl,
        scope: 'fact_checking',
        toolUsed: callResult.toolUsed,
        isSamplePreview: false,
      },
    };
  }

  private evaluateViaSampleAdapter(dto: CheckClaimDto): VerificationVerdict {
    const haystack = `${dto.brand || ''} ${dto.productName} ${dto.claim} ${dto.ingredientsContext || ''}`.toLowerCase();

    let bestMatch: SampleClaimRecord | null = null;
    let bestScore = 0;

    for (const record of SAMPLE_CLAIMS_KB) {
      let score = 0;
      for (const kw of record.matchProductKeywords) {
        if (haystack.includes(kw)) score += 3;
      }
      for (const kw of record.matchClaimKeywords) {
        if (haystack.includes(kw)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestMatch = record;
      }
    }

    // Require clear match (at least one product keyword or strong claim match) so unknown products return truthful "not_covered"
    if (!bestMatch || bestScore < 3) {
      const hasAbsoluteHyperbole = /(overnight|100% pore|miracle|botox in|permanent erase)/i.test(haystack);
      if (hasAbsoluteHyperbole) {
        bestMatch = SAMPLE_CLAIMS_KB.find((r) => r.status === 'unsupported') || null;
      } else {
        bestMatch = null;
      }
    }

    if (!bestMatch) {
      const profileNotes = this.buildProfileFitNotes(dto.skinType, dto.primaryGoal, dto.claim, dto.ingredientsContext);
      return {
        dataSource: 'sample_preview',
        verificationStatus: 'not_covered',
        statusLabel: 'Not Covered in Sample Preview Registry',
        summary: `No verified entry was found for "${dto.brand ? `${dto.brand} ` : ''}${dto.productName}" regarding "${dto.claim}" in the local preview dataset. SkinClaim & Code surfaces this coverage gap honestly rather than inventing clinical claims.`,
        productName: dto.productName.trim(),
        brand: dto.brand?.trim() || '',
        claim: dto.claim.trim(),
        skinProfile: {
          skinType: dto.skinType,
          primaryGoal: dto.primaryGoal,
        },
        scopeConditions: [
          'Live Axioms.ai Truth & Verification MCP (https://mcp.axioms.ai/mcp) is required for broad real-time product & monograph lookup.',
        ],
        caveatsAndDisqualifiers: [
          'Absence from the sample preview registry is not a negative safety verdict—it indicates the claim has not been queried against a live Axioms Truth Pack.',
          ...this.detectIngredientRedFlags(dto.skinType, dto.ingredientsContext),
        ],
        skinProfileFitNotes: profileNotes,
        activePairingGuidance:
          'Verify the full INCI list for fragrance, denatured alcohol, or overlapping exfoliating acids before introducing into your routine.',
        evidenceSources: [],
        checkedAt: new Date().toISOString(),
        mcpMeta: {
          endpoint: this.config.truthMcpUrl,
          scope: 'fact_checking',
          toolUsed: 'sample_preview_adapter',
          isSamplePreview: true,
          notice: 'Sample preview mode active (AXIOMS_API_KEY / OAuth not configured). Truth & Verification runs independently of SimplyCodes deals.',
        },
      };
    }

    const extraWarnings = this.detectIngredientRedFlags(dto.skinType, dto.ingredientsContext);
    const skinTypeNote = bestMatch.fitBySkinType[dto.skinType];
    const goalNote = bestMatch.fitByGoal[dto.primaryGoal];
    const fitNotes = [
      skinTypeNote,
      goalNote,
      ...this.buildProfileFitNotes(dto.skinType, dto.primaryGoal, dto.claim, dto.ingredientsContext),
    ].filter((v): v is string => Boolean(v));

    // Deduplicate fitNotes
    const uniqueFitNotes = Array.from(new Set(fitNotes));

    return {
      dataSource: 'sample_preview',
      verificationStatus: bestMatch.status,
      statusLabel: bestMatch.statusLabel,
      summary: bestMatch.summary,
      productName: dto.productName.trim(),
      brand: dto.brand?.trim() || bestMatch.brand,
      claim: dto.claim.trim(),
      skinProfile: {
        skinType: dto.skinType,
        primaryGoal: dto.primaryGoal,
      },
      scopeConditions: bestMatch.scopeConditions,
      caveatsAndDisqualifiers: [...bestMatch.caveatsAndDisqualifiers, ...extraWarnings],
      skinProfileFitNotes: uniqueFitNotes,
      activePairingGuidance: bestMatch.activePairingGuidance,
      evidenceSources: bestMatch.evidenceSources,
      checkedAt: new Date().toISOString(),
      mcpMeta: {
        endpoint: this.config.truthMcpUrl,
        scope: 'fact_checking',
        toolUsed: 'sample_preview_adapter',
        isSamplePreview: true,
        notice: 'Sample preview mode active (AXIOMS_API_KEY / OAuth not configured).',
      },
    };
  }

  private detectIngredientRedFlags(skinType: SkinType, ingredientsContext?: string): string[] {
    if (!ingredientsContext?.trim()) return [];
    const text = ingredientsContext.toLowerCase();
    const warnings: string[] = [];

    if ((skinType === 'sensitive' || skinType === 'dry') && /(fragrance|parfum|linalool|limonene|essential oil)/i.test(text)) {
      warnings.push('Declared fragrance or volatile essential oil compounds increase contact sensitivity risk for dry/sensitive barriers.');
    }
    if ((skinType === 'sensitive' || skinType === 'dry') && /(alcohol denat|sd alcohol)/i.test(text)) {
      warnings.push('Denatured alcohol high in the ingredient list can accelerate surface lipid stripping.');
    }
    if (/(glycolic|salicylic|retinol|tretinoin)/i.test(text) && /(benzoyl peroxide|ascorbic)/i.test(text)) {
      warnings.push('Multiple high-potency actives noted—introduce one product at a time and separate AM/PM usage.');
    }
    return warnings;
  }

  private buildProfileFitNotes(
    skinType: SkinType,
    primaryGoal: PrimaryGoal,
    claim: string,
    ingredientsContext?: string,
  ): string[] {
    const notes: string[] = [];
    const lowerClaim = claim.toLowerCase();

    if (skinType === 'sensitive' && /(exfoli|acid|peel|retinol|scrub)/i.test(lowerClaim)) {
      notes.push('Sensitive skin profile: favor buffered concentrations, limit frequency to 1–2x/week initially, and watch for delayed stinging.');
    }
    if (skinType === 'oily' && /(rich|balm|heavy|butter|oil)/i.test(lowerClaim)) {
      notes.push('Oily skin profile: rich occlusive textures are best reserved for dry patches or post-retinoid recovery nights.');
    }
    if (primaryGoal === 'barrier' && /(exfoli|resurfac|peel|high-strength)/i.test(lowerClaim)) {
      notes.push('Goal conflict check: active resurfacing works against acute barrier repair—prioritize bland ceramides/panthenol until calm.');
    }
    if (primaryGoal === 'tone' && !/(spf|sunscreen)/i.test(lowerClaim)) {
      notes.push('Tone & Dark Spots goal: any pigment-correcting claim requires daily broad-spectrum SPF 30+ to prevent UV rebound.');
    }
    if (ingredientsContext && ingredientsContext.trim().length > 0 && notes.length === 0) {
      notes.push(`Evaluated with submitted ingredient context (${skinType} skin, ${primaryGoal} priority).`);
    }

    return notes;
  }

  private defaultLabelForStatus(status: VerificationStatus): string {
    switch (status) {
      case 'verified':
        return 'Verified Claim';
      case 'conditional':
        return 'Conditionally Supported';
      case 'unsupported':
        return 'Unsupported / Disqualified';
      case 'pending':
        return 'Pending Verification';
      default:
        return 'Not Covered';
    }
  }
}

@Controller('api/verification')
export class VerificationController {
  constructor(
    @Inject(VerificationService)
    private readonly verificationService: VerificationService,
  ) {}

  @Post('check')
  async checkClaim(
    @Body(
      new ValidationPipe({
        expectedType: CheckClaimDto,
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    )
    dto: CheckClaimDto,
  ): Promise<VerificationVerdict> {
    return this.verificationService.checkClaim(dto);
  }
}

@Module({
  imports: [McpClientModule],
  controllers: [VerificationController],
  providers: [VerificationService],
})
export class VerificationModule {}
