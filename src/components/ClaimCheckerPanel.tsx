import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MessageCircleQuestion,
  SearchCheck,
  Send,
  ShieldAlert,
  ThumbsUp,
} from 'lucide-react';
import { motion } from 'motion/react';
import { CollapsibleCard } from './CollapsibleCard';
import { HonestStateCard } from './HonestStateCard';
import { InfoTooltip } from './InfoTooltip';
import type {
  AskQuestionResult,
  BlemishType,
  CategoryConsultResult,
  ProductCategory,
  SkinType,
  VerificationStatus,
  VerificationVerdict,
} from '../types/api';

interface ClaimCheckerPanelProps {
  skinType: SkinType;
  blemishType: BlemishType;
  category: ProductCategory;
  onSelectMerchantForDeals: (merchantDomainOrBrand: string) => void;
  onApiActivity: () => void;
}

interface PresetExample {
  label: string;
  productName: string;
  brand: string;
  claim: string;
  category: ProductCategory;
  ingredientsContext?: string;
  suggestedMerchant?: string;
}

const PRESET_EXAMPLES: PresetExample[] = [
  {
    label: 'CeraVe · Barrier Cream',
    productName: 'Moisturizing Cream',
    brand: 'CeraVe',
    claim: 'barrier repair for compromised skin',
    category: 'moisturizer',
    ingredientsContext: 'ceramides NP/AP/EOP, petrolatum, cholesterol',
    suggestedMerchant: 'ulta.com',
  },
  {
    label: "Paula's Choice · 2% BHA",
    productName: '2% BHA Liquid Exfoliant',
    brand: "Paula's Choice",
    claim: 'gentle daily exfoliant for congested pores',
    category: 'exfoliant',
    ingredientsContext: 'salicylic acid 2%, methylpropanediol',
    suggestedMerchant: 'paulaschoice.com',
  },
  {
    label: 'La Roche-Posay · Cicaplast',
    productName: 'Cicaplast Baume B5+',
    brand: 'La Roche-Posay',
    claim: 'soothing barrier recovery for sensitive skin',
    category: 'moisturizer',
    ingredientsContext: 'panthenol 5%, madecassoside, shea butter',
    suggestedMerchant: 'laroche-posay.us',
  },
  {
    label: 'The Ordinary · 10% Niacinamide',
    productName: 'Niacinamide 10% + Zinc 1%',
    brand: 'The Ordinary',
    claim: 'gentle barrier and oil-control serum',
    category: 'serum',
    ingredientsContext: 'niacinamide 10%, zinc PCA 1%',
    suggestedMerchant: 'theordinary.com',
  },
  {
    label: 'Overnight Scar Hype',
    productName: 'Overnight Scar Eraser Concentrate',
    brand: 'Lumina',
    claim: 'erases deep acne scars overnight and permanently shrinks pores',
    category: 'serum',
  },
  {
    label: 'Exosome Serum (Pending)',
    productName: 'Cellular Exosome Peptide Ampoule',
    brand: 'BioLab',
    claim: 'exosome cellular reprogramming for dermal renewal',
    category: 'serum',
  },
];

const QUICK_QUESTIONS = [
  'Can I mix salicylic acid and benzoyl peroxide?',
  'Do pimple patches work on deep under-skin bumps?',
  'Why does my moisturizer sting on red pimples?',
  'How long do dark marks take to fade?',
];

const STATUS_META: Record<
  VerificationStatus,
  {
    badgeLabel: string;
    surfaceClass: string;
    badgeClass: string;
    textClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  verified: {
    badgeLabel: 'Verified Claim',
    surfaceClass: 'bg-[#ECFDF5] border-[#6EE7B7]',
    badgeClass: 'bg-[#D1FAE5] text-[#065F46] border-[#6EE7B7]',
    textClass: 'text-[#065F46]',
    Icon: CheckCircle2,
  },
  conditional: {
    badgeLabel: 'Works With Limits',
    surfaceClass: 'bg-[#FFFBEB] border-[#FCD34D]',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
    textClass: 'text-[#92400E]',
    Icon: AlertTriangle,
  },
  unsupported: {
    badgeLabel: 'Not Backed',
    surfaceClass: 'bg-[#FFF1F2] border-[#FDA4AF]',
    badgeClass: 'bg-[#FFE4E6] text-[#9F1239] border-[#FDA4AF]',
    textClass: 'text-[#9F1239]',
    Icon: AlertCircle,
  },
  pending: {
    badgeLabel: 'Pending Science',
    surfaceClass: 'bg-[#EFF6FF] border-[#93C5FD]',
    badgeClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
    textClass: 'text-[#1E40AF]',
    Icon: Clock,
  },
  not_covered: {
    badgeLabel: 'Not Covered Yet',
    surfaceClass: 'bg-[#F1F5F9] border-[#CBD5E1]',
    badgeClass: 'bg-[#E2E8F0] text-[#334155] border-[#CBD5E1]',
    textClass: 'text-[#334155]',
    Icon: HelpCircle,
  },
  rate_capped: {
    badgeLabel: 'rate_capped',
    surfaceClass: 'bg-[#FFFBEB] border-[#FCD34D]',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]',
    textClass: 'text-[#92400E]',
    Icon: ShieldAlert,
  },
  rate_limited: {
    badgeLabel: 'rate_limited',
    surfaceClass: 'bg-[#EFF6FF] border-[#93C5FD]',
    badgeClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#93C5FD]',
    textClass: 'text-[#1E40AF]',
    Icon: Clock,
  },
};

const SKIN_LABELS: Record<SkinType, string> = {
  dry: 'Dry',
  oily: 'Oily',
  combo: 'Combo',
  sensitive: 'Sensitive',
};

const BLEMISH_LABELS: Record<BlemishType, string> = {
  whiteheads: 'Whiteheads',
  blackheads: 'Blackheads',
  inflamed_pimples: 'Red Pimples',
  dark_marks: 'Dark Marks',
  prevention: 'Clear / Prevent',
};

const CATEGORY_LABELS: Record<ProductCategory, string> = {
  cleanser: 'Cleanser',
  exfoliant: 'Exfoliant',
  serum: 'Serum',
  moisturizer: 'Moisturizer',
  sunscreen: 'Sunscreen',
  spot_patch: 'Spot Patch',
};

export function ClaimCheckerPanel({
  skinType,
  blemishType,
  category,
  onSelectMerchantForDeals,
  onApiActivity,
}: ClaimCheckerPanelProps) {
  const [consultGuide, setConsultGuide] = useState<CategoryConsultResult | null>(null);
  const [consultLoading, setConsultLoading] = useState(false);

  // Ask a Skincare Question state
  const [questionInput, setQuestionInput] = useState(
    'Can I mix salicylic acid and benzoyl peroxide?',
  );
  const [qaResult, setQaResult] = useState<AskQuestionResult | null>(null);
  const [qaLoading, setQaLoading] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);

  // Specific Product & Claim state
  const [productName, setProductName] = useState('2% BHA Liquid Exfoliant');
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

  useEffect(() => {
    let active = true;
    setConsultLoading(true);

    fetch('/api/verification/consult', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ skinType, blemishType, category }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CategoryConsultResult | null) => {
        if (active && data) {
          setConsultGuide(data);
          onApiActivity();
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setConsultLoading(false);
      });

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skinType, blemishType, category]);

  const submitQuestion = async (overrideQuestion?: string) => {
    const q = (overrideQuestion ?? questionInput).trim();
    if (!q) {
      setQaError('Type a question above or tap one of the quick question chips.');
      return;
    }

    setQaLoading(true);
    setQaError(null);

    try {
      const res = await fetch('/api/verification/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          skinType,
          blemishType,
          category,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(' ')
          : data.message || 'Unable to answer question right now.';
        throw new Error(msg);
      }
      setQaResult(data as AskQuestionResult);
      onApiActivity();
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Unable to reach Q&A service.');
    } finally {
      setQaLoading(false);
    }
  };

  const runVerification = async (override?: {
    productName: string;
    brand: string;
    claim: string;
    category?: ProductCategory;
    ingredientsContext: string;
  }) => {
    const payload = {
      productName: (override?.productName ?? productName).trim(),
      brand: (override?.brand ?? brand).trim() || undefined,
      claim: (override?.claim ?? claim).trim(),
      skinType,
      blemishType,
      category: override?.category ?? category,
      ingredientsContext: (override?.ingredientsContext ?? ingredientsContext).trim() || undefined,
    };

    if (!payload.productName || !payload.claim) {
      setError('Enter both a product name and the skincare claim you want to check.');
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
          : data.message || 'Unable to check claim right now.';
        throw new Error(msg);
      }

      setVerdict(data as VerificationVerdict);
      hasEvaluatedRef.current = true;
      onApiActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach verification service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!hasEvaluatedRef.current) return;
    void runVerification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skinType, blemishType, category]);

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
      category: preset.category,
      ingredientsContext: preset.ingredientsContext || '',
    });
  };

  const statusInfo = verdict ? STATUS_META[verdict.verificationStatus] : null;
  const StatusIcon = statusInfo?.Icon;

  return (
    <section aria-labelledby="what-matters-heading" className="flex flex-col gap-5 sm:gap-6 min-w-0">
      {/* 1. Category "What Actually Matters" Collapsible Card */}
      <CollapsibleCard
        headingLevel="h1"
        headingId="what-matters-heading"
        title={
          <span className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-[#18181B]">
            What Actually Matters in {CATEGORY_LABELS[category]}s
          </span>
        }
        tooltip={
          <InfoTooltip
            label="Category guide info"
            text="Shows what actually works for your tapped Skin Type + Blemish Type combo so you skip overpriced hype."
          />
        }
        badge={
          <span className="inline-flex items-center px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] whitespace-nowrap shrink-0">
            {SKIN_LABELS[skinType]} · {BLEMISH_LABELS[blemishType]}
          </span>
        }
      >
        {consultGuide &&
          (consultGuide.honestState === 'rate_capped' ||
            consultGuide.honestState === 'rate_limited') && (
            <div className="mb-4">
              <HonestStateCard
                state={consultGuide.honestState}
                title={
                  consultGuide.honestState === 'rate_capped'
                    ? 'Truth Lookup Cap Reached'
                    : 'Briefly Rate Limited'
                }
                message={
                  consultGuide.stateNotice ||
                  'Upstream Axioms throttled this request cleanly without crashing.'
                }
                retryAfterSeconds={consultGuide.retryAfterSeconds}
              />
            </div>
          )}

        {consultLoading && !consultGuide ? (
          <div className="h-32 bg-[#FFF7ED] rounded-xl animate-pulse" />
        ) : consultGuide ? (
          <div
            className={`flex flex-col gap-4 sm:gap-5 transition-opacity duration-150 ${consultLoading ? 'opacity-65' : 'opacity-100'}`}
          >
            <ul className="flex flex-col gap-2 text-sm sm:text-[15px] text-[#27272A] leading-relaxed">
              {consultGuide.whatActuallyMatters.map((point) => (
                <li key={point} className="flex items-start gap-2.5">
                  <span className="text-[#EA580C] font-bold mt-0.5 shrink-0" aria-hidden="true">
                    •
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ul>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 pt-2 border-t border-[#FED7AA]/60">
              <div className="bg-[#ECFDF5] border border-[#A7F3D0] hover:border-[#34D399] rounded-xl p-3.5 sm:p-4 transition-colors duration-150">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#065F46] mb-2">
                  <ThumbsUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Look for on the label</span>
                </div>
                <ul className="flex flex-col gap-2 text-xs sm:text-sm text-[#064E3B]">
                  {consultGuide.lookForIngredients.map((item) => (
                    <li key={item.ingredient}>
                      <span className="font-bold">{item.ingredient}:</span> {item.why}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="bg-[#FFF1F2] border border-[#FECDD3] hover:border-[#FB7185] rounded-xl p-3.5 sm:p-4 transition-colors duration-150">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9F1239] mb-2">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Skip or watch out</span>
                </div>
                <ul className="flex flex-col gap-2 text-xs sm:text-sm text-[#881337]">
                  {consultGuide.skipOrWatchOut.map((item) => (
                    <li key={item.label}>
                      <span className="font-bold">{item.label}:</span> {item.why}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 text-xs sm:text-sm text-[#3F3F46] pt-2 border-t border-[#FED7AA]/60">
              <div className="flex items-start gap-1.5">
                <div>
                  <span className="font-bold text-[#18181B]">Will it clog pores? </span>
                  {consultGuide.poreClogRisk}
                </div>
                <InfoTooltip
                  label="Pore clog info"
                  text="Non-comedogenic isn't strictly regulated on labels, so checking gel vs heavy wax/oil textures matters more."
                />
              </div>
              <div>
                <span className="font-bold text-[#18181B]">Smart teen move: </span>
                {consultGuide.teenRoutineTip}
              </div>
            </div>

            <div className="text-xs text-[#52525B] flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#FED7AA]/60">
              <span className="break-words">
                Tools:{' '}
                <span className="font-mono font-semibold text-[#2563EB]">
                  {consultGuide.mcpMeta.toolsUsed.join(' + ')}
                </span>
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FFF7ED] border border-[#FED7AA] font-semibold text-[#C2410C] whitespace-nowrap shrink-0">
                {consultGuide.dataSource === 'live_mcp' ? 'Live Axioms MCP' : 'Sample Preview Data'}
              </span>
            </div>
          </div>
        ) : null}
      </CollapsibleCard>

      {/* 2. Ask a Skincare Question Collapsible Card */}
      <CollapsibleCard
        headingLevel="h2"
        className="bg-[#FFFDF9] border border-[#FDBA74]/80 hover:border-[#FB923C] hover:shadow-md rounded-2xl transition-all duration-150"
        title={
          <span className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-extrabold text-[#18181B]">
            <MessageCircleQuestion className="w-5 h-5 text-[#EA580C] shrink-0" aria-hidden="true" />
            <span>Ask a Skincare Question</span>
          </span>
        }
        tooltip={
          <InfoTooltip
            label="Ask a question help"
            text="Answers use your active Skin Type, Blemish Type, and Category via axioms_consult + axioms_ground."
          />
        }
        badge={
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74] whitespace-nowrap shrink-0">
            axioms_consult + axioms_ground
          </span>
        }
        subtitle={
          <>
            Curious if two actives clash or whether a viral trick works for{' '}
            <span className="font-bold text-[#18181B]">{SKIN_LABELS[skinType]}</span> skin +{' '}
            <span className="font-bold text-[#18181B]">{BLEMISH_LABELS[blemishType]}</span>? Ask
            below.
          </>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion();
          }}
          className="flex flex-col sm:flex-row gap-3 pt-1"
        >
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            placeholder="Ask anything, e.g. Can I mix salicylic acid and benzoyl peroxide?"
            className="w-full flex-1 px-3.5 py-2.5 text-sm bg-white border border-[#FDBA74] rounded-xl text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#EA580C] transition-colors"
          />
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            disabled={qaLoading}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            {qaLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Answering...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Ask Now</span>
              </>
            )}
          </motion.button>
        </form>

        {/* Quick Question Chips */}
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQuestionInput(q);
                void submitQuestion(q);
              }}
              className="max-w-full min-h-[36px] px-3 py-1.5 text-xs font-semibold rounded-full bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#9A3412] border border-[#FED7AA] transition-colors text-left"
            >
              {q}
            </button>
          ))}
        </div>

        {qaError && (
          <div
            role="alert"
            className="mt-4 bg-[#FFF1F2] border border-[#FDA4AF] rounded-xl p-3.5 text-xs sm:text-sm text-[#9F1239]"
          >
            {qaError}
          </div>
        )}

        {qaResult && (
          <motion.div
            key={qaResult.checkedAt}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18 }}
            className="mt-4 pt-4 border-t border-[#FED7AA]/70"
          >
            {qaResult.honestState === 'rate_capped' || qaResult.honestState === 'rate_limited' ? (
              <HonestStateCard
                state={qaResult.honestState}
                title={qaResult.answerTitle}
                message={qaResult.stateNotice || qaResult.directAnswer}
                retryAfterSeconds={qaResult.retryAfterSeconds}
              />
            ) : (
              <div className="bg-white border border-[#FED7AA] rounded-xl p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-[#18181B]">
                    {qaResult.answerTitle}
                  </h3>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border whitespace-nowrap shrink-0 ${
                      qaResult.confidenceLabel === 'Grounded Science'
                        ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7]'
                        : 'bg-[#FFFBEB] text-[#92400E] border-[#FCD34D]'
                    }`}
                  >
                    {qaResult.confidenceLabel}
                  </span>
                </div>

                {qaResult.stateNotice && (
                  <div className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3 py-2">
                    {qaResult.stateNotice}
                  </div>
                )}

                <p className="text-sm text-[#27272A] leading-relaxed">{qaResult.directAnswer}</p>

                {qaResult.keyTakeaways.length > 0 && (
                  <ul className="flex flex-col gap-1 text-xs sm:text-sm text-[#3F3F46]">
                    {qaResult.keyTakeaways.map((t) => (
                      <li key={t}>• {t}</li>
                    ))}
                  </ul>
                )}

                {qaResult.watchOuts.length > 0 && (
                  <div className="bg-[#FFF1F2] border border-[#FECDD3] rounded-lg p-3 text-xs text-[#881337]">
                    <span className="font-bold">Watch out: </span>
                    {qaResult.watchOuts.join(' ')}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </CollapsibleCard>

      {/* 3. Specific Product & Claim Checker Collapsible Card */}
      <CollapsibleCard
        headingLevel="h2"
        title={
          <span className="font-display text-lg sm:text-xl font-extrabold text-[#18181B]">
            Check a Product &amp; Claim
          </span>
        }
        tooltip={
          <InfoTooltip
            label="Claim checker info"
            text="Tests whether a brand's marketing promise holds up for your selected skin & blemish combo."
          />
        }
        badge={
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE] whitespace-nowrap shrink-0">
            axioms_ground
          </span>
        }
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#18181B]">Product name</span>
              <input
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g., Moisturizing Cream"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF5] border border-[#FDBA74] rounded-xl text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#18181B]">
                Brand <span className="text-[#71717A] font-normal">(optional)</span>
              </span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g., CeraVe or Paula's Choice"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF5] border border-[#FDBA74] rounded-xl text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#18181B]">What does the label or TikTok say?</span>
            <input
              type="text"
              value={claim}
              onChange={(e) => setClaim(e.target.value)}
              placeholder="e.g., gentle daily exfoliant or barrier repair for stressed skin"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF5] border border-[#FDBA74] rounded-xl text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#18181B]">
              Key ingredients or other stuff you use{' '}
              <span className="text-[#71717A] font-normal">(optional)</span>
            </span>
            <input
              type="text"
              value={ingredientsContext}
              onChange={(e) => setIngredientsContext(e.target.value)}
              placeholder="e.g., salicylic acid 2%, fragrance-free, using benzoyl peroxide wash"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF5] border border-[#FDBA74] rounded-xl text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#2563EB] focus:bg-white transition-colors"
            />
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="text-xs text-[#52525B]">
              Checking for <span className="font-bold text-[#18181B]">{SKIN_LABELS[skinType]}</span> ·{' '}
              <span className="font-bold text-[#18181B]">{BLEMISH_LABELS[blemishType]}</span>
            </div>

            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={loading}
              className="w-full sm:w-auto min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Checking...</span>
                </>
              ) : (
                <>
                  <SearchCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Check Product &amp; Claim</span>
                </>
              )}
            </motion.button>
          </div>
        </form>

        <div className="mt-5 pt-4 border-t border-[#FED7AA]/60">
          <div className="text-xs font-bold text-[#52525B] mb-2">Tap a sample product chip</div>
          <div className="flex flex-wrap gap-2">
            {PRESET_EXAMPLES.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="max-w-full min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] rounded-full transition-colors truncate focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </CollapsibleCard>

      {error && (
        <div
          role="alert"
          className="bg-[#FFF1F2] border border-[#FDA4AF] rounded-2xl p-4 flex items-start gap-3 text-sm text-[#9F1239]"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div>{error}</div>
        </div>
      )}

      {verdict &&
        (verdict.honestState === 'rate_capped' || verdict.honestState === 'rate_limited') && (
          <HonestStateCard
            state={verdict.honestState}
            title={verdict.statusLabel}
            message={verdict.stateNotice || verdict.summary}
            retryAfterSeconds={verdict.retryAfterSeconds}
          />
        )}

      {/* 4. Product Claim Verdict Collapsible Card */}
      {verdict &&
        verdict.honestState !== 'rate_capped' &&
        verdict.honestState !== 'rate_limited' &&
        statusInfo &&
        StatusIcon && (
          <CollapsibleCard
            key={verdict.checkedAt}
            headingLevel="h3"
            className={`bg-white border border-[#FDBA74]/80 hover:border-[#FB923C] hover:shadow-md rounded-2xl transition-all duration-150 ${loading ? 'opacity-65' : 'opacity-100'}`}
            title={
              <span className="font-display text-base sm:text-lg font-bold text-[#18181B]">
                {verdict.brand ? `${verdict.brand} — ${verdict.productName}` : verdict.productName}
              </span>
            }
            badge={
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 ${statusInfo.badgeClass}`}
              >
                <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{statusInfo.badgeLabel}</span>
              </span>
            }
            subtitle={
              <>
                Claim: &ldquo;{verdict.claim}&rdquo; · {SKIN_LABELS[verdict.skinProfile.skinType]} /{' '}
                {BLEMISH_LABELS[verdict.skinProfile.blemishType]}
              </>
            }
          >
            <div
              className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border ${statusInfo.surfaceClass} mb-4`}
            >
              <div className={`inline-flex items-center gap-2 text-xs sm:text-sm font-bold ${statusInfo.textClass}`}>
                <StatusIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{verdict.statusLabel}</span>
              </div>
            </div>

            <p className="text-[15px] text-[#27272A] leading-relaxed mb-4">{verdict.summary}</p>

            {verdict.skinProfileFitNotes.length > 0 && (
              <div className="py-3.5 border-t border-[#FED7AA]/60">
                <h4 className="text-sm font-bold text-[#18181B] mb-2">
                  How this fits {SKIN_LABELS[verdict.skinProfile.skinType]} skin +{' '}
                  {BLEMISH_LABELS[verdict.skinProfile.blemishType]}
                </h4>
                <ul className="flex flex-col gap-1.5 text-sm text-[#3F3F46]">
                  {verdict.skinProfileFitNotes.map((note) => (
                    <li key={note}>• {note}</li>
                  ))}
                </ul>
              </div>
            )}

            {verdict.scopeConditions.length > 0 && (
              <div className="py-3.5 border-t border-[#FED7AA]/60">
                <h4 className="text-sm font-bold text-[#18181B] mb-2">When the claim holds up</h4>
                <ul className="flex flex-col gap-1.5 text-sm text-[#3F3F46]">
                  {verdict.scopeConditions.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            )}

            {verdict.caveatsAndDisqualifiers.length > 0 && (
              <div className="py-3.5 border-t border-[#FED7AA]/60">
                <h4 className="text-sm font-bold text-[#9F1239] mb-2">Watch out for</h4>
                <ul className="flex flex-col gap-1.5 text-sm text-[#881337]">
                  {verdict.caveatsAndDisqualifiers.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            )}

            {verdict.activePairingGuidance && (
              <div className="py-3.5 border-t border-[#FED7AA]/60">
                <h4 className="text-sm font-bold text-[#18181B] mb-1">Don&apos;t accidentally over-dry</h4>
                <p className="text-sm text-[#3F3F46] leading-relaxed">
                  {verdict.activePairingGuidance}
                </p>
              </div>
            )}

            <div className="pt-3.5 border-t border-[#FED7AA]/60 flex flex-wrap items-center justify-between gap-3 text-xs text-[#52525B]">
              <span>
                Tools:{' '}
                <span className="font-mono font-semibold text-[#2563EB]">
                  {verdict.mcpMeta.toolsUsed.join(' + ')}
                </span>
              </span>

              {(verdict.verificationStatus === 'verified' ||
                verdict.verificationStatus === 'conditional') &&
                (suggestedMerchant || verdict.brand) && (
                  <button
                    type="button"
                    onClick={() => onSelectMerchantForDeals(suggestedMerchant || verdict.brand)}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F5F3FF] hover:bg-[#EDE9FE] text-xs font-bold text-[#6D28D9] border border-[#DDD6FE] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Scan {suggestedMerchant || verdict.brand} for working codes</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </button>
                )}
            </div>
          </CollapsibleCard>
        )}
    </section>
  );
}
