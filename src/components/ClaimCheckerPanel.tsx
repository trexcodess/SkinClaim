import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  SearchCheck,
} from 'lucide-react';
import type {
  PrimaryGoal,
  SkinType,
  VerificationStatus,
  VerificationVerdict,
} from '../types/api';

interface ClaimCheckerPanelProps {
  skinType: SkinType;
  primaryGoal: PrimaryGoal;
  onSelectMerchantForDeals: (merchantDomainOrBrand: string) => void;
}

interface PresetExample {
  label: string;
  productName: string;
  brand: string;
  claim: string;
  ingredientsContext?: string;
  suggestedMerchant?: string;
}

const PRESET_EXAMPLES: PresetExample[] = [
  {
    label: 'CeraVe · Barrier Repair',
    productName: 'Moisturizing Cream',
    brand: 'CeraVe',
    claim: 'barrier repair for compromised skin',
    ingredientsContext: 'ceramides NP/AP/EOP, petrolatum, cholesterol',
    suggestedMerchant: 'ulta.com',
  },
  {
    label: "Paula's Choice · 2% BHA",
    productName: 'Skin Perfecting 2% BHA Liquid Exfoliant',
    brand: "Paula's Choice",
    claim: 'gentle daily exfoliant for congested pores',
    ingredientsContext: 'salicylic acid 2%, methylpropanediol',
    suggestedMerchant: 'paulaschoice.com',
  },
  {
    label: 'La Roche-Posay · Cicaplast',
    productName: 'Cicaplast Baume B5+',
    brand: 'La Roche-Posay',
    claim: 'soothing barrier recovery for sensitive skin',
    ingredientsContext: 'panthenol 5%, madecassoside, shea butter',
    suggestedMerchant: 'laroche-posay.us',
  },
  {
    label: 'The Ordinary · 10% Niacinamide',
    productName: 'Niacinamide 10% + Zinc 1%',
    brand: 'The Ordinary',
    claim: 'gentle barrier and oil-control serum',
    ingredientsContext: 'niacinamide 10%, zinc PCA 1%',
    suggestedMerchant: 'theordinary.com',
  },
  {
    label: 'Miracle Claim (Unsupported)',
    productName: 'Overnight Scar Eraser Concentrate',
    brand: 'Lumina',
    claim: 'erases deep acne scars overnight and permanently shrinks pores',
  },
  {
    label: 'Exosome Serum (Pending)',
    productName: 'Cellular Exosome Peptide Ampoule',
    brand: 'BioLab',
    claim: 'exosome cellular reprogramming for dermal renewal',
  },
];

const STATUS_META: Record<
  VerificationStatus,
  {
    badgeLabel: string;
    surfaceClass: string;
    textClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  verified: {
    badgeLabel: 'Verified Claim',
    surfaceClass: 'bg-[#EEF6F0] border-[#CFE3D4]',
    textClass: 'text-[#166534]',
    Icon: CheckCircle2,
  },
  conditional: {
    badgeLabel: 'Conditionally Supported',
    surfaceClass: 'bg-[#FEF7EC] border-[#F3DFB8]',
    textClass: 'text-[#92400E]',
    Icon: AlertTriangle,
  },
  unsupported: {
    badgeLabel: 'Unsupported / Disqualified',
    surfaceClass: 'bg-[#FEF2F2] border-[#F5C6C6]',
    textClass: 'text-[#991B1B]',
    Icon: AlertCircle,
  },
  pending: {
    badgeLabel: 'Pending Verification',
    surfaceClass: 'bg-[#F1F5F9] border-[#D7E0EA]',
    textClass: 'text-[#334155]',
    Icon: Clock,
  },
  not_covered: {
    badgeLabel: 'Not Covered in Registry',
    surfaceClass: 'bg-[#F4F5F4] border-[#DCE0DC]',
    textClass: 'text-[#47524C]',
    Icon: HelpCircle,
  },
};

const GOAL_LABELS: Record<PrimaryGoal, string> = {
  barrier: 'Barrier',
  blemishes: 'Blemishes',
  tone: 'Tone / Dark Spots',
  hydration: 'Hydration',
};

const SKIN_LABELS: Record<SkinType, string> = {
  dry: 'Dry',
  oily: 'Oily',
  combo: 'Combo',
  sensitive: 'Sensitive',
};

export function ClaimCheckerPanel({
  skinType,
  primaryGoal,
  onSelectMerchantForDeals,
}: ClaimCheckerPanelProps) {
  const [productName, setProductName] = useState('Skin Perfecting 2% BHA Liquid Exfoliant');
  const [brand, setBrand] = useState("Paula's Choice");
  const [claim, setClaim] = useState('gentle daily exfoliant for congested pores');
  const [ingredientsContext, setIngredientsContext] = useState(
    'salicylic acid 2%, methylpropanediol',
  );
  const [suggestedMerchant, setSuggestedMerchant] = useState<string | null>('paulaschoice.com');

  const [verdict, setVerdict] = useState<VerificationVerdict | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasEvaluatedRef = useRef(false);

  const runVerification = async (override?: {
    productName: string;
    brand: string;
    claim: string;
    ingredientsContext: string;
  }) => {
    const payload = {
      productName: (override?.productName ?? productName).trim(),
      brand: (override?.brand ?? brand).trim() || undefined,
      claim: (override?.claim ?? claim).trim(),
      skinType,
      primaryGoal,
      ingredientsContext: (override?.ingredientsContext ?? ingredientsContext).trim() || undefined,
    };

    if (!payload.productName || !payload.claim) {
      setError('Enter both a skincare product name and a specific claim to evaluate.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/verification/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(' ')
          : data.message || 'Unable to verify claim right now.';
        throw new Error(msg);
      }

      setVerdict(data as VerificationVerdict);
      hasEvaluatedRef.current = true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach verification service.');
    } finally {
      setLoading(false);
    }
  };

  // Keep skin-profile fit notes synchronized whenever the user switches Skin Type or Primary Goal
  useEffect(() => {
    if (!hasEvaluatedRef.current) return;
    void runVerification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skinType, primaryGoal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSuggestedMerchant(brand.trim() || null);
    void runVerification();
  };

  const applyPreset = (preset: PresetExample) => {
    setProductName(preset.productName);
    setBrand(preset.brand);
    setClaim(preset.claim);
    setIngredientsContext(preset.ingredientsContext || '');
    setSuggestedMerchant(preset.suggestedMerchant || preset.brand || null);
    void runVerification({
      productName: preset.productName,
      brand: preset.brand,
      claim: preset.claim,
      ingredientsContext: preset.ingredientsContext || '',
    });
  };

  const statusInfo = verdict ? STATUS_META[verdict.verificationStatus] : null;
  const StatusIcon = statusInfo?.Icon;

  return (
    <section aria-labelledby="claim-checker-heading" className="flex flex-col gap-6">
      <div className="bg-white border border-[#DFE3DF] rounded-xl p-6">
        <div className="flex flex-col gap-1.5 mb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1
              id="claim-checker-heading"
              className="font-display text-2xl font-semibold tracking-tight text-[#141916]"
            >
              Facial Care Claim &amp; Fit Checker
            </h1>
            <span className="text-xs text-[#6E7872]">
              Axioms.ai Truth &amp; Verification · Scope: fact_checking
            </span>
          </div>
          <p className="text-sm text-[#525C56] leading-relaxed">
            Evaluate ingredient claims and routine suitability for your selected skin profile before checking any store offers.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#141916]">Product name</span>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g., Moisturizing Cream"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBF9] border border-[#D4DAD4] rounded-lg text-[#141916] placeholder:text-[#86908A] focus:outline-none focus:border-[#1D4E45] focus:bg-white transition-colors"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#141916]">
                Brand <span className="text-[#6E7872] font-normal">(optional)</span>
              </span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., CeraVe or La Roche-Posay"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBF9] border border-[#D4DAD4] rounded-lg text-[#141916] placeholder:text-[#86908A] focus:outline-none focus:border-[#1D4E45] focus:bg-white transition-colors"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#141916]">Specific skincare claim to verify</span>
            <input
              type="text"
              value={claim}
              onChange={(e) => setClaim(e.target.value)}
              placeholder="e.g., barrier repair for compromised skin or gentle daily exfoliant"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBF9] border border-[#D4DAD4] rounded-lg text-[#141916] placeholder:text-[#86908A] focus:outline-none focus:border-[#1D4E45] focus:bg-white transition-colors"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#141916]">
              Active ingredients or routine context{' '}
              <span className="text-[#6E7872] font-normal">(optional)</span>
            </span>
            <input
              type="text"
              value={ingredientsContext}
              onChange={(e) => setIngredientsContext(e.target.value)}
              placeholder="e.g., salicylic acid 2%, fragrance-free, using with evening retinol"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBF9] border border-[#D4DAD4] rounded-lg text-[#141916] placeholder:text-[#86908A] focus:outline-none focus:border-[#1D4E45] focus:bg-white transition-colors"
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-xs text-[#525C56]">
              Evaluating for <span className="font-medium text-[#141916]">{SKIN_LABELS[skinType]}</span> skin ·{' '}
              <span className="font-medium text-[#141916]">{GOAL_LABELS[primaryGoal]}</span> goal
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D4E45] hover:bg-[#163D36] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Verifying Claim...</span>
                </>
              ) : (
                <>
                  <SearchCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Verify Claim &amp; Fit</span>
                </>
              )}
            </button>
          </div>
        </form>

        {/* Quick Examples Row */}
        <div className="mt-5 pt-4 border-t border-[#ECEEEB]">
          <div className="text-xs font-medium text-[#525C56] mb-2">Sample claims to test</div>
          <div className="flex flex-wrap gap-2">
            {PRESET_EXAMPLES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-2.5 py-1.5 text-xs text-[#34403A] bg-[#F7F8F7] hover:bg-[#ECEEEB] border border-[#DFE3DF] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="bg-[#FEF2F2] border border-[#F5C6C6] rounded-xl p-4 flex items-start gap-3 text-sm text-[#991B1B]"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div>{error}</div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && !verdict && (
        <div
          aria-busy="true"
          className="bg-white border border-[#DFE3DF] rounded-xl p-6 flex flex-col gap-4 animate-pulse"
        >
          <div className="h-5 w-48 bg-[#EFF1EF] rounded" />
          <div className="h-4 w-full bg-[#EFF1EF] rounded" />
          <div className="h-4 w-5/6 bg-[#EFF1EF] rounded" />
          <div className="h-20 w-full bg-[#F7F8F7] rounded" />
        </div>
      )}

      {/* Empty State before first run */}
      {!loading && !verdict && !error && (
        <div className="bg-white border border-[#DFE3DF] rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#141916] mb-1.5">
            Ready for independent claim verification
          </h2>
          <p className="text-sm text-[#525C56] leading-relaxed">
            Submit a product and claim above—or pick a sample claim—to inspect clinical substantiation, scope conditions, irritant disqualifiers, and tailored fit notes for your skin profile.
          </p>
        </div>
      )}

      {/* Verdict Card */}
      {verdict && statusInfo && StatusIcon && (
        <article
          aria-live="polite"
          className={`bg-white border border-[#DFE3DF] rounded-xl p-6 transition-opacity duration-150 ${loading ? 'opacity-65' : 'opacity-100'}`}
        >
          {/* Verdict Status Banner (All-around hairline border, never border-l-4) */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg border ${statusInfo.surfaceClass} mb-5`}
          >
            <div className={`inline-flex items-center gap-2 text-sm font-semibold ${statusInfo.textClass}`}>
              <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{verdict.statusLabel}</span>
            </div>

            <span className="text-xs font-medium text-[#525C56]">
              {verdict.dataSource === 'live_mcp' ? 'Live Axioms MCP' : 'Sample Preview Data'}
            </span>
          </div>

          {/* Evaluated Product & Claim Metadata (Zero-pill unboxed typography) */}
          <div className="flex flex-col gap-1.5 mb-4">
            <h2 className="text-lg font-semibold text-[#141916]">
              {verdict.brand ? `${verdict.brand} — ${verdict.productName}` : verdict.productName}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#525C56]">
              <span>Claim: &ldquo;{verdict.claim}&rdquo;</span>
              <span aria-hidden="true">·</span>
              <span>
                Profile: {SKIN_LABELS[verdict.skinProfile.skinType]} / {GOAL_LABELS[verdict.skinProfile.primaryGoal]}
              </span>
              <span aria-hidden="true">·</span>
              <span>State: {statusInfo.badgeLabel}</span>
            </div>
          </div>

          <p className="text-[15px] text-[#222925] leading-relaxed mb-6">{verdict.summary}</p>

          {/* Skin-Profile Fit Notes */}
          {verdict.skinProfileFitNotes.length > 0 && (
            <div className="py-4 border-t border-[#ECEEEB]">
              <h3 className="text-sm font-semibold text-[#141916] mb-2">
                Fit for {SKIN_LABELS[verdict.skinProfile.skinType]} Skin &amp; {GOAL_LABELS[verdict.skinProfile.primaryGoal]} Goal
              </h3>
              <ul className="flex flex-col gap-2 text-sm text-[#34403A]">
                {verdict.skinProfileFitNotes.map((note) => (
                  <li key={note} className="leading-relaxed">
                    • {note}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Scope Conditions */}
          {verdict.scopeConditions.length > 0 && (
            <div className="py-4 border-t border-[#ECEEEB]">
              <h3 className="text-sm font-semibold text-[#141916] mb-2">
                Scope Conditions &amp; Substantiation Boundaries
              </h3>
              <ul className="flex flex-col gap-2 text-sm text-[#34403A]">
                {verdict.scopeConditions.map((item) => (
                  <li key={item} className="leading-relaxed">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Caveats & Disqualifiers */}
          {verdict.caveatsAndDisqualifiers.length > 0 && (
            <div className="py-4 border-t border-[#ECEEEB]">
              <h3 className="text-sm font-semibold text-[#141916] mb-2">
                Caveats &amp; Disqualifiers
              </h3>
              <ul className="flex flex-col gap-2 text-sm text-[#6B2D2D]">
                {verdict.caveatsAndDisqualifiers.map((item) => (
                  <li key={item} className="leading-relaxed">
                    • {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Active Ingredient Pairing Guidance */}
          {verdict.activePairingGuidance && (
            <div className="py-4 border-t border-[#ECEEEB]">
              <h3 className="text-sm font-semibold text-[#141916] mb-1.5">
                Active Ingredient Pairing Guidance
              </h3>
              <p className="text-sm text-[#34403A] leading-relaxed">
                {verdict.activePairingGuidance}
              </p>
            </div>
          )}

          {/* Evidence Sources & Post-Verdict Action */}
          <div className="pt-4 border-t border-[#ECEEEB] flex flex-col gap-3">
            {verdict.evidenceSources.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-[#525C56] mb-1.5">Reference Sources</h3>
                <ul className="flex flex-col gap-1 text-xs text-[#525C56]">
                  {verdict.evidenceSources.map((src) => (
                    <li key={src.title}>
                      {src.title}
                      {src.authority ? ` · ${src.authority}` : ''}
                      {src.year ? ` (${src.year})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#6E7872]">
              <span>
                Tool: <span className="font-mono">{verdict.mcpMeta.toolUsed}</span>
                {verdict.mcpMeta.notice ? ` · ${verdict.mcpMeta.notice}` : ''}
              </span>

              {(verdict.verificationStatus === 'verified' ||
                verdict.verificationStatus === 'conditional') &&
                (suggestedMerchant || verdict.brand) && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectMerchantForDeals(suggestedMerchant || verdict.brand)
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D4E45] hover:text-[#163D36] underline-offset-4 hover:underline whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45]"
                  >
                    <span>Look up checkout deals for {suggestedMerchant || verdict.brand}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
            </div>
          </div>
        </article>
      )}
    </section>
  );
}
