import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  ScanSearch,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { CollapsibleCard } from './CollapsibleCard';
import { HonestStateCard } from './HonestStateCard';
import { InfoTooltip } from './InfoTooltip';
import type { DealOutcome, DealsLookupResponse, VerifiedDealOffer } from '../types/api';

interface DealsPanelProps {
  externalMerchantTrigger: { merchant: string; nonce: number } | null;
  onApiActivity: () => void;
}

const SAMPLE_MERCHANTS = [
  'ulta.com',
  'paulaschoice.com',
  'sephora.com',
  'dermstore.com',
  'laroche-posay.us',
  'cerave.com',
  'theordinary.com',
];

const HONEST_STATE_TESTS = [
  { label: 'Test merchant_not_found', query: 'unknownskinstore.com' },
  { label: 'Test rate_capped', query: 'ratecap-test.com' },
  { label: 'Test rate_limited', query: 'ratelimit-test.com' },
];

const OUTCOME_OPTIONS: { value: DealOutcome; label: string }[] = [
  { value: 'worked', label: 'Worked' },
  { value: 'failed', label: 'Failed' },
  { value: 'expired', label: 'Expired' },
  { value: 'not_applicable', label: 'Not applicable' },
];

function formatShortDate(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function DealsPanel({ externalMerchantTrigger, onApiActivity }: DealsPanelProps) {
  const [merchant, setMerchant] = useState('ulta.com');
  const [subtotalInput, setSubtotalInput] = useState('35');
  const [dealsData, setDealsData] = useState<DealsLookupResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submittingOutcome, setSubmittingOutcome] = useState<string | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState<
    Record<string, { outcome: DealOutcome; message: string }>
  >({});

  const lookupDeals = async (merchantToQuery: string, subtotalValue: string) => {
    const trimmedMerchant = merchantToQuery.trim();
    if (!trimmedMerchant) {
      setError('Enter an exact store domain (like ulta.com) or full brand name.');
      return;
    }

    const params = new URLSearchParams({ merchant: trimmedMerchant });
    const cleanSubtotal = subtotalValue.trim();
    if (cleanSubtotal !== '') {
      const parsed = Number(cleanSubtotal);
      if (Number.isNaN(parsed) || parsed < 0) {
        setError('Cart total must be a valid dollar number.');
        return;
      }
      params.set('subtotal', String(parsed));
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/deals?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const msg = Array.isArray(data.message)
          ? data.message.join(' ')
          : data.message || 'Unable to scan store right now.';
        throw new Error(msg);
      }

      setDealsData(data as DealsLookupResponse);
      onApiActivity();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach SimplyCodes deals service.');
      setDealsData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void lookupDeals('ulta.com', '35');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!externalMerchantTrigger) return;
    setMerchant(externalMerchantTrigger.merchant);
    void lookupDeals(externalMerchantTrigger.merchant, subtotalInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalMerchantTrigger]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void lookupDeals(merchant, subtotalInput);
  };

  const handleCopyCode = async (offer: VerifiedDealOffer) => {
    if (!offer.code) return;
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopiedId(offer.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === offer.id ? null : prev));
      }, 1800);
    } catch {
      setCopiedId(offer.id);
    }
  };

  const handleReportOutcome = async (offer: VerifiedDealOffer, outcome: DealOutcome) => {
    const targetMerchant =
      dealsData?.resolvedMerchantDomain || dealsData?.resolvedMerchantName || merchant;
    const actionKey = `${offer.id}:${outcome}`;
    setSubmittingOutcome(actionKey);

    try {
      const subtotalNum = subtotalInput.trim() !== '' ? Number(subtotalInput) : undefined;
      const res = await fetch('/api/deals/outcome', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchant: targetMerchant,
          dealId: offer.id,
          code: offer.code || undefined,
          outcome,
          subtotal:
            typeof subtotalNum === 'number' && !Number.isNaN(subtotalNum)
              ? subtotalNum
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to save checkout outcome.');
      }

      setOutcomeNotes((prev) => ({
        ...prev,
        [offer.id]: { outcome, message: data.message },
      }));

      if (data.updatedOfferStats && dealsData) {
        setDealsData({
          ...dealsData,
          offers: dealsData.offers.map((item) =>
            item.id === offer.id
              ? { ...item, feedbackSummary: data.updatedOfferStats }
              : item,
          ),
        });
      }
      onApiActivity();
    } catch (err) {
      setOutcomeNotes((prev) => ({
        ...prev,
        [offer.id]: {
          outcome,
          message: err instanceof Error ? err.message : 'Unable to submit outcome.',
        },
      }));
    } finally {
      setSubmittingOutcome(null);
    }
  };

  const scanStatusBadge = (status: DealsLookupResponse['storeScan']['scanStatus']) => {
    switch (status) {
      case 'verified_store':
        return 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]';
      case 'partner_retailer_recommended':
        return 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E40AF]';
      case 'limited_history':
      case 'rate_capped':
        return 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]';
      case 'rate_limited':
        return 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E40AF]';
      default:
        return 'bg-[#FFF1F2] border-[#FECDD3] text-[#9F1239]';
    }
  };

  return (
    <aside aria-labelledby="deals-panel-heading" className="flex flex-col gap-5 sm:gap-6 min-w-0">
      {/* 1. Store Search Collapsible Card */}
      <CollapsibleCard
        headingLevel="h2"
        headingId="deals-panel-heading"
        title={
          <span className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-[#18181B]">
            Store Scan &amp; Promo Codes
          </span>
        }
        tooltip={
          <InfoTooltip
            label="Store scan help"
            text="Runs get_merchant_verification + get_merchant_codes + axioms_resolve_checkout to verify the store and rank codes that actually work."
          />
        }
        badge={
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE] whitespace-nowrap shrink-0">
            SimplyCodes
          </span>
        }
        subtitle="Check which codes work at checkout—kept totally separate from skincare truth checks."
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-1">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#18181B]">
              Exact store domain or brand name
            </span>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="e.g., ulta.com or paulaschoice.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FFFBF5] border border-[#FDBA74] rounded-xl text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#7C3AED] focus:bg-white transition-colors"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-bold text-[#18181B]">
                Your cart total <span className="text-[#71717A] font-normal">(optional)</span>
              </span>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#52525B]">
                  $
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={subtotalInput}
                  onChange={(e) => setSubtotalInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-7 pr-3.5 py-2.5 text-sm tabular-nums bg-[#FFFBF5] border border-[#FDBA74] rounded-xl text-[#18181B] placeholder:text-[#A1A1AA] focus:outline-none focus:border-[#7C3AED] focus:bg-white transition-colors"
                />
              </div>
            </label>

            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] sm:min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Scanning...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>Scan Store &amp; Codes</span>
                </>
              )}
            </motion.button>
          </div>
        </form>

        <div className="mt-5 pt-4 border-t border-[#FED7AA]/60 flex flex-col gap-3">
          <div>
            <div className="text-xs font-bold text-[#52525B] mb-2">Tap a store chip to scan</div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_MERCHANTS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMerchant(m);
                    void lookupDeals(m, subtotalInput);
                  }}
                  className="min-h-[34px] px-3 py-1 text-xs font-mono font-semibold text-[#5B21B6] bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] rounded-full transition-colors whitespace-nowrap shrink-0"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold text-[#71717A] mb-1.5 flex items-center gap-1">
              <span>Preview honest fallback states</span>
              <InfoTooltip
                label="Honest states info"
                text="Verify how the app handles merchant_not_found, rate_capped, and rate_limited smoothly without crashing."
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {HONEST_STATE_TESTS.map((t) => (
                <button
                  key={t.query}
                  type="button"
                  onClick={() => {
                    setMerchant(t.query);
                    void lookupDeals(t.query, subtotalInput);
                  }}
                  className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-[#9A3412] bg-[#FFF7ED] hover:bg-[#FFEDD5] border border-[#FED7AA] rounded-full transition-colors whitespace-nowrap shrink-0"
                >
                  {t.label}
                </button>
              ))}
            </div>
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

      {dealsData && (
        <div className="flex flex-col gap-5 min-w-0" aria-live="polite">
          {/* Honest State Card when rate_capped / rate_limited / merchant_not_found */}
          {dealsData.honestState !== 'ok' && (
            <HonestStateCard
              state={dealsData.honestState}
              title={dealsData.storeScan.scanLabel}
              message={dealsData.stateNotice || dealsData.storeScan.checkoutNotes}
              retryAfterSeconds={dealsData.retryAfterSeconds}
              actionLabel={
                dealsData.honestState === 'merchant_not_found' ? 'Try ulta.com instead' : 'Retry scan'
              }
              onAction={() => {
                const target =
                  dealsData.honestState === 'merchant_not_found' ? 'ulta.com' : merchant;
                setMerchant(target);
                void lookupDeals(target, subtotalInput);
              }}
            />
          )}

          {/* 2. Store Scan Report Collapsible Card */}
          <CollapsibleCard
            key={`scan-${dealsData.checkedAt}`}
            headingLevel="h3"
            headerClassName="px-4 py-4 sm:px-5 sm:py-4"
            bodyClassName="px-4 pb-4 pt-0 sm:px-5 sm:pb-5"
            title={
              <span className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-[#18181B]">
                <ScanSearch className="w-4 h-4 text-[#7C3AED] shrink-0" aria-hidden="true" />
                <span className="break-words">Store Scan: {dealsData.storeScan.merchantName}</span>
              </span>
            }
            badge={
              dealsData.storeScan.domain ? (
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-[#F5F3FF] text-[#5B21B6] border border-[#DDD6FE] whitespace-nowrap shrink-0">
                  {dealsData.storeScan.domain}
                </span>
              ) : undefined
            }
          >
            <div className="flex flex-col gap-4">
              <div
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold ${scanStatusBadge(dealsData.storeScan.scanStatus)}`}
              >
                {dealsData.storeScan.scanLabel}
              </div>

              <div className="grid grid-cols-3 gap-2 sm:gap-3 py-3 border-y border-[#FED7AA]/60 text-center">
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-extrabold text-[#18181B] tabular-nums">
                    {dealsData.storeScan.activeVerifiedCount}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[#52525B]">Verified now</div>
                </div>
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-extrabold text-[#18181B] tabular-nums">
                    {dealsData.storeScan.totalTrackedCodes}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[#52525B]">Offers found</div>
                </div>
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-extrabold text-[#059669] tabular-nums">
                    {dealsData.storeScan.medianSuccessRate !== null
                      ? `${dealsData.storeScan.medianSuccessRate}%`
                      : '—'}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[#52525B]">Median pass</div>
                </div>
              </div>

              <ul className="flex flex-col gap-1.5 text-xs sm:text-sm text-[#3F3F46]">
                {dealsData.storeScan.trustHighlights.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>

              <div className="text-xs text-[#52525B] bg-[#FFF7ED] border border-[#FED7AA] rounded-xl px-3.5 py-2.5">
                <span className="font-bold text-[#18181B]">Checkout tip: </span>
                {dealsData.storeScan.checkoutNotes}
              </div>

              <div className="text-xs text-[#52525B] flex flex-wrap items-center justify-between gap-2">
                <span className="break-words">
                  Tools:{' '}
                  <span className="font-mono font-semibold text-[#7C3AED]">
                    {dealsData.mcpMeta.toolsUsed.join(' + ')}
                  </span>
                </span>
                <span className="whitespace-nowrap">
                  Scanned {formatShortDate(dealsData.storeScan.lastScannedAt) || 'today'}
                </span>
              </div>
            </div>
          </CollapsibleCard>

          {/* 3. Ranked Working Promo Code Collapsible Cards */}
          {dealsData.offers.length > 0 &&
            dealsData.offers.map((offer, index) => {
              const verifiedDate = formatShortDate(offer.lastVerifiedAt);
              const recordedNote = outcomeNotes[offer.id];

              return (
                <CollapsibleCard
                  key={offer.id}
                  headingLevel="h3"
                  headerClassName="px-4 py-4 sm:px-5 sm:py-4"
                  bodyClassName="px-4 pb-4 pt-0 sm:px-5 sm:pb-5"
                  className="bg-white border border-[#FDBA74]/80 hover:border-[#7C3AED] hover:shadow-md rounded-2xl transition-all duration-150"
                  title={
                    <span className="text-sm sm:text-base font-bold text-[#18181B]">
                      {offer.title}
                    </span>
                  }
                  badge={
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-xs font-bold whitespace-nowrap shrink-0 ${
                        offer.worksLikelihood === 'High Chance'
                          ? 'bg-[#ECFDF5] text-[#065F46] border-[#6EE7B7]'
                          : offer.worksLikelihood === 'Tested'
                            ? 'bg-[#FFFBEB] text-[#92400E] border-[#FCD34D]'
                            : 'bg-[#F1F5F9] text-[#475569] border-[#CBD5E1]'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        #{index + 1} · {offer.worksLikelihood}
                      </span>
                    </span>
                  }
                  subtitle={
                    <span className="inline-flex flex-wrap items-center gap-2 text-xs text-[#52525B] tabular-nums">
                      {offer.code && (
                        <code className="font-mono font-bold text-[#5B21B6] bg-[#F5F3FF] px-1.5 py-0.5 rounded">
                          {offer.code}
                        </code>
                      )}
                      {offer.successRate !== null && (
                        <span className="font-bold text-[#059669]">{offer.successRate}% worked</span>
                      )}
                      {verifiedDate && <span>Checked {verifiedDate}</span>}
                    </span>
                  }
                >
                  <div className="flex flex-col gap-3.5">
                    <p className="text-sm text-[#52525B] leading-relaxed">{offer.description}</p>

                    {(offer.minSpend !== null || offer.channelNotes) && (
                      <div className="flex flex-col gap-1 text-xs text-[#52525B]">
                        {offer.minSpend !== null && (
                          <div className="tabular-nums">
                            Minimum spend:{' '}
                            <span className="font-bold text-[#18181B]">
                              ${offer.minSpend.toFixed(2)}
                            </span>
                            {offer.appliesToSubtotal === true && (
                              <span className="text-[#059669] font-bold"> · Fits your cart</span>
                            )}
                            {offer.appliesToSubtotal === false &&
                              offer.amountNeededForMinSpend !== null && (
                                <span className="text-[#D97706] font-bold">
                                  {' '}
                                  · Add ${offer.amountNeededForMinSpend.toFixed(2)} more to unlock
                                </span>
                              )}
                          </div>
                        )}
                        {offer.channelNotes && <div>{offer.channelNotes}</div>}
                      </div>
                    )}

                    {offer.code ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 bg-[#F5F3FF] border border-[#DDD6FE] rounded-xl">
                        <code className="font-mono text-sm font-bold tracking-wide text-[#5B21B6] break-all">
                          {offer.code}
                        </code>
                        <motion.button
                          whileTap={{ scale: 0.95 }}
                          type="button"
                          onClick={() => void handleCopyCode(offer)}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-white hover:bg-[#EDE9FE] border border-[#C4B5FD] text-[#4C1D95] transition-colors whitespace-nowrap shrink-0"
                        >
                          {copiedId === offer.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                              <span className="text-[#059669]">Copied!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy code</span>
                            </>
                          )}
                        </motion.button>
                      </div>
                    ) : (
                      <div className="text-xs font-medium text-[#52525B] bg-[#FFF7ED] border border-[#FED7AA] rounded-xl px-3.5 py-2">
                        No code needed — automatic cart discount or store policy
                      </div>
                    )}

                    {(offer.deal_url || offer.store_url || offer.reveal_url) && (
                      <div className="flex flex-wrap items-center gap-4 text-xs pt-0.5">
                        {offer.deal_url && (
                          <a
                            href={offer.deal_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[32px] inline-flex items-center gap-1 font-bold text-[#7C3AED] hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Deal link</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                        {offer.reveal_url && (
                          <a
                            href={offer.reveal_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[32px] inline-flex items-center gap-1 font-bold text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Reveal URL</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                        {offer.store_url && (
                          <a
                            href={offer.store_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[32px] inline-flex items-center gap-1 font-semibold text-[#52525B] hover:text-[#18181B] hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Go to store</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}

                    <div className="pt-3 border-t border-[#FED7AA]/60 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#52525B]">
                          Did this work at checkout?
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {OUTCOME_OPTIONS.map((opt) => {
                            const isSelected = recordedNote?.outcome === opt.value;
                            const isBusy = submittingOutcome === `${offer.id}:${opt.value}`;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={Boolean(submittingOutcome)}
                                onClick={() => void handleReportOutcome(offer, opt.value)}
                                className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 ${
                                  isSelected
                                    ? 'bg-[#059669] text-white border-[#059669]'
                                    : 'bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#18181B] border-[#FED7AA]'
                                }`}
                              >
                                {isBusy ? 'Saving...' : opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {recordedNote && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#059669]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{recordedNote.message}</span>
                        </div>
                      )}

                      {offer.feedbackSummary && (
                        <div className="text-xs text-[#52525B] tabular-nums">
                          Feedback: {offer.feedbackSummary.worked} worked ·{' '}
                          {offer.feedbackSummary.failed} failed ·{' '}
                          {offer.feedbackSummary.expired} expired ·{' '}
                          {offer.feedbackSummary.not_applicable} not applicable
                        </div>
                      )}
                    </div>
                  </div>
                </CollapsibleCard>
              );
            })}
        </div>
      )}
    </aside>
  );
}
