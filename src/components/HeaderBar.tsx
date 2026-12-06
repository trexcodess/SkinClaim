import { useEffect, useState } from 'react';
import { ChevronDown, FileText, Layers, RefreshCw, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { CollapsibleCard } from './CollapsibleCard';
import { InfoTooltip } from './InfoTooltip';
import type {
  ApiLogsResponse,
  BlemishType,
  EndpointStatusSnapshot,
  ProductCategory,
  SkinType,
} from '../types/api';

interface HeaderBarProps {
  skinType: SkinType;
  onSkinTypeChange: (value: SkinType) => void;
  blemishType: BlemishType;
  onBlemishTypeChange: (value: BlemishType) => void;
  category: ProductCategory;
  onCategoryChange: (value: ProductCategory) => void;
  status: EndpointStatusSnapshot | null;
  statusError: boolean;
  logRefreshSignal: number;
}

const SKIN_TYPE_OPTIONS: { value: SkinType; label: string }[] = [
  { value: 'dry', label: 'Dry' },
  { value: 'oily', label: 'Oily' },
  { value: 'combo', label: 'Combo' },
  { value: 'sensitive', label: 'Sensitive' },
];

const BLEMISH_TYPE_OPTIONS: { value: BlemishType; label: string }[] = [
  { value: 'whiteheads', label: 'Whiteheads' },
  { value: 'blackheads', label: 'Blackheads' },
  { value: 'inflamed_pimples', label: 'Red Pimples' },
  { value: 'dark_marks', label: 'Dark Marks' },
  { value: 'prevention', label: 'Clear / Prevent' },
];

const CATEGORY_OPTIONS: { value: ProductCategory; label: string }[] = [
  { value: 'cleanser', label: 'Cleanser' },
  { value: 'exfoliant', label: 'Exfoliant' },
  { value: 'serum', label: 'Serum' },
  { value: 'moisturizer', label: 'Moisturizer' },
  { value: 'sunscreen', label: 'Sunscreen' },
  { value: 'spot_patch', label: 'Spot Patch' },
];

export function HeaderBar({
  skinType,
  onSkinTypeChange,
  blemishType,
  onBlemishTypeChange,
  category,
  onCategoryChange,
  status,
  statusError,
  logRefreshSignal,
}: HeaderBarProps) {
  const [showEndpoints, setShowEndpoints] = useState(false);
  const [showLogger, setShowLogger] = useState(false);
  const [logsData, setLogsData] = useState<ApiLogsResponse | null>(null);
  const [logsLoading, setLogsLoading] = useState(false);

  const isLive = status?.truthVerification.mode === 'live_mcp';
  const statusText = statusError
    ? 'Backend offline'
    : !status
      ? 'Connecting...'
      : isLive
        ? 'Live Axioms MCP'
        : 'Preview Mode';

  const activeSkinLabel = SKIN_TYPE_OPTIONS.find((o) => o.value === skinType)?.label ?? skinType;
  const activeBlemishLabel =
    BLEMISH_TYPE_OPTIONS.find((o) => o.value === blemishType)?.label ?? blemishType;
  const activeCategoryLabel =
    CATEGORY_OPTIONS.find((o) => o.value === category)?.label ?? category;

  const fetchLogs = async () => {
    setLogsLoading(true);
    try {
      const res = await fetch('/api/logs?limit=25');
      if (res.ok) {
        const data = (await res.json()) as ApiLogsResponse;
        setLogsData(data);
      }
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    if (showLogger) {
      void fetchLogs();
    }
  }, [showLogger, logRefreshSignal]);

  return (
    <>
      {/* Slim Sticky Top Bar (stays within mobile 15% sticky height cap) */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-[#FDBA74]/70 sticky top-0 z-30">
        <div className="max-w-[1340px] mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-3 py-2.5 sm:py-3">
            <div className="flex items-center gap-2 min-w-0">
              <a
                href="/"
                className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EA580C] rounded-sm"
              >
                SkinClaim <span className="text-[#EA580C]">&amp;</span> Code
              </a>
              <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74] whitespace-nowrap shrink-0">
                13+ Skincare Guide
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs shrink-0">
              <span className="hidden xl:inline-flex items-center gap-1.5 text-[#52525B] mr-1 whitespace-nowrap shrink-0">
                <Layers className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                <span>Truth checks &amp; deals stay separate</span>
                <InfoTooltip
                  label="Why truth and deals stay separate"
                  text="Store promo codes never change whether a product actually fits your skin or breakouts. Science checks happen first, discounts second."
                />
              </span>

              <button
                type="button"
                onClick={() => setShowLogger((prev) => !prev)}
                aria-expanded={showLogger}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
                  showLogger
                    ? 'bg-[#18181B] text-white border-[#18181B]'
                    : 'bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#18181B] border-[#FDBA74]'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">API Read Log</span>
                <span className="sm:hidden">Log</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEndpoints((prev) => !prev)}
                aria-expanded={showEndpoints}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border border-[#FDBA74] bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#18181B] font-semibold transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <ShieldCheck
                  className={`w-3.5 h-3.5 shrink-0 ${isLive ? 'text-[#059669]' : 'text-[#EA580C]'}`}
                  aria-hidden="true"
                />
                <span className="hidden sm:inline">{statusText}</span>
                <span className="sm:hidden">{isLive ? 'Live' : 'Preview'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#52525B] transition-transform duration-150 ${showEndpoints ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Expandable Endpoint & MCP Tools Drawer */}
          <AnimatePresence>
            {showEndpoints && status && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="py-4 border-t border-[#FED7AA]/60 bg-[#FFF7ED] -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 max-h-[70vh] overflow-y-auto"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="bg-white rounded-xl border border-[#FED7AA] p-3.5 flex flex-col gap-1">
                    <div className="font-bold text-[#18181B]">
                      Truth &amp; Category Guidance MCP
                      <span className="text-[#52525B] font-normal">
                        {' '}
                        · Scope: {status.truthVerification.scope}
                      </span>
                    </div>
                    <div className="font-mono text-[#2563EB] break-all">
                      {status.truthVerification.endpoint}
                    </div>
                    <div className="text-[#52525B]">
                      Tools: <span className="font-mono">axioms_consult</span>,{' '}
                      <span className="font-mono">axioms_ground</span>
                    </div>
                  </div>

                  <div className="bg-white rounded-xl border border-[#FED7AA] p-3.5 flex flex-col gap-1">
                    <div className="font-bold text-[#18181B]">
                      SimplyCodes Deals &amp; Store Scan MCP
                      <span className="text-[#52525B] font-normal">
                        {' '}
                        · Scope: {status.dealsResolution.scope}
                      </span>
                    </div>
                    <div className="font-mono text-[#7C3AED] break-all">
                      {status.dealsResolution.endpoint}
                    </div>
                    <div className="text-[#52525B]">
                      Tools: <span className="font-mono">get_merchant_codes</span>,{' '}
                      <span className="font-mono">axioms_resolve_checkout</span>,{' '}
                      <span className="font-mono">get_merchant_verification</span>,{' '}
                      <span className="font-mono">report_code_outcome</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Expandable Logger File Viewer Drawer */}
          <AnimatePresence>
            {showLogger && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="py-4 border-t border-[#FED7AA]/60 bg-[#18181B] text-[#FAFAFA] -mx-3 sm:-mx-6 lg:-mx-8 px-3 sm:px-6 lg:px-8 max-h-[70vh] overflow-y-auto"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      API Read Data Logger ({logsData?.logFile || 'logs/api-reads.log'})
                    </h2>
                    <p className="text-xs text-[#A1A1AA]">
                      Live sanitized API reads &amp; honest states (rate_capped, rate_limited, merchant_not_found)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchLogs()}
                    disabled={logsLoading}
                    className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full bg-[#27272A] hover:bg-[#3F3F46] text-white border border-[#3F3F46] transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${logsLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>Refresh Log</span>
                  </button>
                </div>

                <div className="max-h-60 overflow-y-auto rounded-xl border border-[#27272A] bg-[#09090B] p-3 font-mono text-xs flex flex-col gap-2">
                  {!logsData || logsData.entries.length === 0 ? (
                    <div className="text-[#A1A1AA]">
                      No log entries yet. Tap any skin combo, ask a question, or scan a store!
                    </div>
                  ) : (
                    logsData.entries.map((entry, idx) => (
                      <div
                        key={`${entry.timestamp}-${idx}`}
                        className="border-b border-[#27272A] last:border-b-0 pb-2 last:pb-0 flex flex-col gap-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[#FDBA74]">
                            [{new Date(entry.timestamp).toLocaleTimeString()}] {entry.eventType}
                            {entry.toolName ? ` · ${entry.toolName}` : ''}
                          </span>
                          <span className="text-[#A1A1AA] tabular-nums">
                            {entry.dataSource || ''}
                            {typeof entry.durationMs === 'number' ? ` · ${entry.durationMs}ms` : ''}
                          </span>
                        </div>
                        <div className="text-[#FAFAFA] break-words">{entry.summary}</div>
                        {entry.readData && (
                          <pre className="text-[11px] text-[#7DD3FC] whitespace-pre-wrap break-all bg-[#18181B] rounded-lg p-2">
                            {JSON.stringify(entry.readData)}
                          </pre>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      {/* Collapsible Tappable Skin Combo Card (Scrolls naturally so mobile keeps full viewport!) */}
      <div className="max-w-[1340px] w-full mx-auto px-3 sm:px-6 lg:px-8 pt-5 sm:pt-6">
        <CollapsibleCard
          headingLevel="h2"
          headingId="skin-combo-heading"
          className="bg-white/95 border border-[#FDBA74]/90 hover:border-[#FB923C] hover:shadow-md rounded-2xl transition-all duration-150"
          headerClassName="px-4 py-3.5 sm:px-6 sm:py-4"
          bodyClassName="px-4 pb-4 pt-1 sm:px-6 sm:pb-5"
          title={
            <span className="inline-flex items-center gap-2 font-display text-base sm:text-lg font-extrabold text-[#18181B]">
              <SlidersHorizontal className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
              <span>Pick Your Skin Combo</span>
            </span>
          }
          tooltip={
            <InfoTooltip
              label="Skin combo help"
              text="Tap any Skin Type, Blemish Type, and Product Category combo to instantly see what ingredients actually matter."
            />
          }
          badge={
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74] whitespace-nowrap shrink-0">
              {activeSkinLabel} · {activeBlemishLabel} · {activeCategoryLabel}
            </span>
          }
        >
          <div className="pt-2 border-t border-[#FED7AA]/60 flex flex-col gap-3">
            <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4">
              <div className="flex items-center gap-1.5 lg:w-32 shrink-0">
                <span className="text-xs font-extrabold text-[#18181B]">1. Skin Type</span>
                <InfoTooltip
                  label="Skin Type help"
                  text="Dry feels tight or flaky; Oily gets shiny fast; Combo is shiny in the T-zone (forehead/nose/chin) and normal or dry on cheeks; Sensitive stings easily."
                />
              </div>
              <div role="group" aria-label="Skin Type" className="flex flex-wrap items-center gap-2">
                {SKIN_TYPE_OPTIONS.map((opt) => {
                  const active = skinType === opt.value;
                  return (
                    <motion.button
                      key={opt.value}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSkinTypeChange(opt.value)}
                      className={`min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 py-1.5 text-xs font-bold rounded-full border transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                        active
                          ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                          : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] border-[#BFDBFE]'
                      }`}
                    >
                      {opt.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4">
              <div className="flex items-center gap-1.5 lg:w-32 shrink-0">
                <span className="text-xs font-extrabold text-[#18181B]">2. Blemish Type</span>
                <InfoTooltip
                  label="Blemish Type help"
                  text="Whiteheads are closed bumps; Blackheads are open oil plugs; Red Pimples are swollen/tender; Dark Marks are flat spots left after a pimple heals."
                />
              </div>
              <div
                role="group"
                aria-label="Blemish Type"
                className="flex flex-wrap items-center gap-2"
              >
                {BLEMISH_TYPE_OPTIONS.map((opt) => {
                  const active = blemishType === opt.value;
                  return (
                    <motion.button
                      key={opt.value}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onBlemishTypeChange(opt.value)}
                      className={`min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 py-1.5 text-xs font-bold rounded-full border transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7C3AED] ${
                        active
                          ? 'bg-[#7C3AED] text-white border-[#7C3AED] shadow-sm'
                          : 'bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#4C1D95] border-[#DDD6FE]'
                      }`}
                    >
                      {opt.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4">
              <div className="flex items-center gap-1.5 lg:w-32 shrink-0">
                <span className="text-xs font-extrabold text-[#18181B]">3. Category</span>
                <InfoTooltip
                  label="Product Category help"
                  text="Tap any product type to see what ingredients actually matter for your skin & breakout combo before buying."
                />
              </div>
              <div
                role="group"
                aria-label="Product Category"
                className="flex flex-wrap items-center gap-2"
              >
                {CATEGORY_OPTIONS.map((opt) => {
                  const active = category === opt.value;
                  return (
                    <motion.button
                      key={opt.value}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onCategoryChange(opt.value)}
                      className={`min-h-[40px] sm:min-h-[36px] px-3.5 sm:px-4 py-1.5 text-xs font-bold rounded-full border transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#059669] ${
                        active
                          ? 'bg-[#059669] text-white border-[#059669] shadow-sm'
                          : 'bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#064E3B] border-[#A7F3D0]'
                      }`}
                    >
                      {opt.label}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </div>
        </CollapsibleCard>
      </div>
    </>
  );
}
