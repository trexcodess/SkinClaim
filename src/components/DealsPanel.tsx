import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Search,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import type { DealOutcome, DealsLookupResponse, VerifiedDealOffer } from '../types/api';

interface DealsPanelProps {
  externalMerchantTrigger: { merchant: string; nonce: number } | null;
}

const SAMPLE_MERCHANTS = [
  'paulaschoice.com',
  'dermstore.com',
  'ulta.com',
  'sephora.com',
  'laroche-posay.us',
  'theordinary.com',
];

const OUTCOME_OPTIONS: { value: DealOutcome; label: string }[] = [
  { value: 'worked', label: 'Worked' },
  { value: 'failed', label: 'Failed' },
  { value: 'expired', label: 'Expired' },
  { value: 'not_applicable', label: 'Not applicable' },
];

function formatVerifiedDate(iso: string | null): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function DealsPanel({ externalMerchantTrigger }: DealsPanelProps) {
  const [merchant, setMerchant] = useState('paulaschoice.com');
  const [subtotalInput, setSubtotalInput] = useState('75');
  const [dealsData, setDealsData] = useState<DealsLookupResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submittingOutcome, setSubmittingOutcome] = useState<string | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState<Record<string, { outcome: DealOutcome; message: string }>>({});

  const lookupDeals = async (merchantToQuery: string, subtotalValue: string) => {
    const trimmedMerchant = merchantToQuery.trim();
    if (!trimmedMerchant) {
      setError('Enter an exact merchant domain (e.g., paulaschoice.com) or full brand name.');
      return;
    }

    const params = new URLSearchParams({ merchant: trimmedMerchant });
    const cleanSubtotal = subtotalValue.trim();
    if (cleanSubtotal !== '') {
      const parsed = Number(cleanSubtotal);
      if (Number.isNaN(parsed) || parsed < 0) {
        setError('Cart subtotal must be a valid non-negative dollar amount.');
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
          : data.message || 'Unable to query SimplyCodes deals.';
        throw new Error(msg);
      }

      setDealsData(data as DealsLookupResponse);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach deals service.');
      setDealsData(null);
    } finally {
      setLoading(false);
    }
  };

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
      // Clipboard API blocked in restricted iframe fallback
      setCopiedId(offer.id);
    }
  };

  const handleReportOutcome = async (offer: VerifiedDealOffer, outcome: DealOutcome) => {
    const targetMerchant = dealsData?.resolvedMerchantDomain || dealsData?.resolvedMerchantName || merchant;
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
          subtotal: typeof subtotalNum === 'number' && !Number.isNaN(subtotalNum) ? subtotalNum : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Failed to record checkout outcome.');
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

  return (
    <aside aria-labelledby="deals-panel-heading" className="flex flex-col gap-6">
      <div className="bg-white border border-[#DFE3DF] rounded-xl p-6">
        <div className="flex flex-col gap-1.5 mb-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="deals-panel-heading"
              className="font-display text-xl font-semibold tracking-tight text-[#141916]"
            >
              SimplyCodes Verified Checkout Deals
            </h2>
            <span className="text-xs text-[#6E7872]">Scope: promo_codes</span>
          </div>
          <p className="text-sm text-[#525C56] leading-relaxed">
            Post-evaluation checkout lookup. Discounts never influence whether a skincare claim or skin-profile fit is sound.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-[#141916]">
              Exact merchant domain or full brand name
            </span>
            <input
              type="text"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="e.g., paulaschoice.com or La Roche-Posay"
              className="w-full px-3.5 py-2.5 text-sm bg-[#FAFBF9] border border-[#D4DAD4] rounded-lg text-[#141916] placeholder:text-[#86908A] focus:outline-none focus:border-[#1D4E45] focus:bg-white transition-colors"
            />
            <span className="text-xs text-[#6E7872]">
              Domains are never guessed from partial terms.
            </span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#141916]">
                Cart subtotal <span className="text-[#6E7872] font-normal">(optional)</span>
              </span>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#525C56]">
                  $
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={subtotalInput}
                  onChange={(e) => setSubtotalInput(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-7 pr-3.5 py-2.5 text-sm tabular-nums bg-[#FAFBF9] border border-[#D4DAD4] rounded-lg text-[#141916] placeholder:text-[#86908A] focus:outline-none focus:border-[#1D4E45] focus:bg-white transition-colors"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#141916] hover:bg-[#262E29] disabled:opacity-60 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45]"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Looking up...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" aria-hidden="true" />
                  <span>Find Verified Deals</span>
                </>
              )}
            </button>
          </div>
        </form>

        <div className="mt-5 pt-4 border-t border-[#ECEEEB]">
          <div className="text-xs font-medium text-[#525C56] mb-2">Sample verified merchants</div>
          <div className="flex flex-wrap gap-1.5">
            {SAMPLE_MERCHANTS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMerchant(m);
                  void lookupDeals(m, subtotalInput);
                }}
                className="px-2.5 py-1 text-xs font-mono text-[#34403A] bg-[#F7F8F7] hover:bg-[#ECEEEB] border border-[#DFE3DF] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45]"
              >
                {m}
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

      {/* Empty State */}
      {!loading && !dealsData && !error && (
        <div className="bg-white border border-[#DFE3DF] rounded-xl p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#141916] mb-1.5">
            <Tag className="w-4 h-4 text-[#1D4E45]" aria-hidden="true" />
            <span>Check merchant promo codes after verifying product fit</span>
          </div>
          <p className="text-sm text-[#525C56] leading-relaxed">
            Enter an exact store domain or brand name above to see ranked offers, checkout success rates, minimum-spend notes, and official SimplyCodes / store links.
          </p>
        </div>
      )}

      {/* Results List */}
      {dealsData && (
        <div className="flex flex-col gap-4" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
            <div>
              <h3 className="text-sm font-semibold text-[#141916]">
                {dealsData.resolvedMerchantName}
                {dealsData.resolvedMerchantDomain ? (
                  <span className="font-mono font-normal text-[#525C56]">
                    {' '}
                    ({dealsData.resolvedMerchantDomain})
                  </span>
                ) : null}
              </h3>
              <p className="text-xs text-[#6E7872]">
                {dealsData.offers.length} {dealsData.offers.length === 1 ? 'offer' : 'offers'}
                <span aria-hidden="true"> · </span>
                {dealsData.dataSource === 'live_mcp' ? 'Live SimplyCodes MCP' : 'Sample Preview Data'}
                {dealsData.subtotal !== null ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">Subtotal ${dealsData.subtotal.toFixed(2)}</span>
                  </>
                ) : null}
              </p>
            </div>
          </div>

          {dealsData.offers.length === 0 ? (
            <div className="bg-white border border-[#DFE3DF] rounded-xl p-5 text-sm text-[#525C56] leading-relaxed">
              {dealsData.mcpMeta.notice ||
                `No verified offers found for "${dealsData.merchantQuery}".`}
            </div>
          ) : (
            dealsData.offers.map((offer, index) => {
              const verifiedDate = formatVerifiedDate(offer.lastVerifiedAt);
              const recordedNote = outcomeNotes[offer.id];

              return (
                <article
                  key={offer.id}
                  className="bg-white border border-[#DFE3DF] rounded-xl p-5 flex flex-col gap-3.5"
                >
                  {/* Unboxed Ranking & Verification Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center gap-1.5 font-medium text-[#141916]">
                      <ShieldCheck
                        className={`w-3.5 h-3.5 ${
                          offer.verificationStatus === 'verified'
                            ? 'text-[#166534]'
                            : offer.verificationStatus === 'community_tested'
                              ? 'text-[#92400E]'
                              : 'text-[#525C56]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        #{index + 1}{' '}
                        {offer.verificationStatus === 'verified'
                          ? 'Verified'
                          : offer.verificationStatus === 'community_tested'
                            ? 'Community Tested'
                            : 'Unverified'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[#525C56] tabular-nums">
                      {offer.successRate !== null && (
                        <span>{offer.successRate}% checkout success</span>
                      )}
                      {offer.successRate !== null && verifiedDate && (
                        <span aria-hidden="true">·</span>
                      )}
                      {verifiedDate && <span>Verified {verifiedDate}</span>}
                    </div>
                  </div>

                  {/* Offer Headline & Description */}
                  <div>
                    <h4 className="text-base font-semibold text-[#141916]">{offer.title}</h4>
                    <p className="text-sm text-[#525C56] leading-relaxed mt-1">
                      {offer.description}
                    </p>
                  </div>

                  {/* Minimum Spend & Channel Notes */}
                  <div className="flex flex-col gap-1 text-xs text-[#525C56]">
                    {offer.minSpend !== null && (
                      <div className="tabular-nums">
                        Minimum spend: <span className="font-medium text-[#141916]">${offer.minSpend.toFixed(2)}</span>
                        {offer.appliesToSubtotal === true && (
                          <span className="text-[#166534] font-medium"> · Eligible for current cart</span>
                        )}
                        {offer.appliesToSubtotal === false &&
                          offer.amountNeededForMinSpend !== null && (
                            <span className="text-[#92400E] font-medium">
                              {' '}
                              · Add ${offer.amountNeededForMinSpend.toFixed(2)} more to qualify
                            </span>
                          )}
                      </div>
                    )}
                    {offer.channelNotes && <div>{offer.channelNotes}</div>}
                  </div>

                  {/* Promo Code & One-Tap Copy */}
                  {offer.code ? (
                    <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#FAFBF9] border border-[#DFE3DF] rounded-lg">
                      <code className="font-mono text-sm font-medium tracking-wide text-[#141916]">
                        {offer.code}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyCode(offer)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-white hover:bg-[#EFF1EF] border border-[#D4DAD4] text-[#141916] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45]"
                      >
                        {copiedId === offer.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#166534]" aria-hidden="true" />
                            <span className="text-[#166534]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy code</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="text-xs font-medium text-[#525C56] bg-[#FAFBF9] border border-[#ECEEEB] rounded-lg px-3.5 py-2">
                      No promo code needed — automatic offer or merchant policy
                    </div>
                  )}

                  {/* Untouched Returned Links (deal_url, store_url, reveal_url) */}
                  {(offer.deal_url || offer.store_url || offer.reveal_url) && (
                    <div className="flex flex-wrap items-center gap-4 text-xs pt-1">
                      {offer.deal_url && (
                        <a
                          href={offer.deal_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-[#1D4E45] hover:underline whitespace-nowrap shrink-0"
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
                          className="inline-flex items-center gap-1 font-medium text-[#1D4E45] hover:underline whitespace-nowrap shrink-0"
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
                          className="inline-flex items-center gap-1 font-medium text-[#525C56] hover:text-[#141916] hover:underline whitespace-nowrap shrink-0"
                        >
                          <span>Merchant store</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}

                  {/* Compact Checkout Outcome Feedback Control */}
                  <div className="pt-3 border-t border-[#ECEEEB] flex flex-col gap-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-[#6E7872]">Report checkout outcome</span>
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
                              className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45] ${
                                isSelected
                                  ? 'bg-[#1D4E45] text-white border-[#1D4E45]'
                                  : 'bg-[#FAFBF9] hover:bg-[#EFF1EF] text-[#34403A] border-[#DFE3DF]'
                              }`}
                            >
                              {isBusy ? 'Saving...' : opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {recordedNote && (
                      <div className="inline-flex items-center gap-1.5 text-xs text-[#166534]">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>{recordedNote.message}</span>
                      </div>
                    )}

                    {offer.feedbackSummary && (
                      <div className="text-xs text-[#6E7872] tabular-nums">
                        Session reports: {offer.feedbackSummary.worked} worked ·{' '}
                        {offer.feedbackSummary.failed} failed ·{' '}
                        {offer.feedbackSummary.expired} expired ·{' '}
                        {offer.feedbackSummary.not_applicable} not applicable
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
}
