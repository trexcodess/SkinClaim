import { useState } from 'react';
import { ChevronDown, ShieldCheck, Layers } from 'lucide-react';
import type { EndpointStatusSnapshot, PrimaryGoal, SkinType } from '../types/api';

interface HeaderBarProps {
  skinType: SkinType;
  onSkinTypeChange: (value: SkinType) => void;
  primaryGoal: PrimaryGoal;
  onPrimaryGoalChange: (value: PrimaryGoal) => void;
  status: EndpointStatusSnapshot | null;
  statusError: boolean;
}

const SKIN_TYPE_OPTIONS: { value: SkinType; label: string }[] = [
  { value: 'dry', label: 'Dry' },
  { value: 'oily', label: 'Oily' },
  { value: 'combo', label: 'Combo' },
  { value: 'sensitive', label: 'Sensitive' },
];

const PRIMARY_GOAL_OPTIONS: { value: PrimaryGoal; label: string }[] = [
  { value: 'barrier', label: 'Barrier' },
  { value: 'blemishes', label: 'Blemishes' },
  { value: 'tone', label: 'Tone / Dark Spots' },
  { value: 'hydration', label: 'Hydration' },
];

export function HeaderBar({
  skinType,
  onSkinTypeChange,
  primaryGoal,
  onPrimaryGoalChange,
  status,
  statusError,
}: HeaderBarProps) {
  const [showEndpoints, setShowEndpoints] = useState(false);

  const isLive = status?.truthVerification.mode === 'live_mcp';
  const statusText = statusError
    ? 'Backend offline'
    : !status
      ? 'Connecting...'
      : isLive
        ? 'Live Axioms MCP'
        : 'Sample Preview Mode';

  return (
    <header className="bg-white border-b border-[#DFE3DF]">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Row: Brand Wordmark & Live Endpoint Status */}
        <div className="flex flex-wrap items-center justify-between gap-4 py-4 border-b border-[#ECEEEB]">
          <a
            href="/"
            className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#141916] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4E45] rounded-sm"
          >
            SkinClaim &amp; Code
          </a>

          <div className="flex items-center gap-6 text-xs text-[#525C56]">
            <span className="hidden md:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
              <Layers className="w-3.5 h-3.5 text-[#1D4E45]" aria-hidden="true" />
              <span>Truth verification &amp; checkout deals kept strictly separate</span>
            </span>

            <button
              type="button"
              onClick={() => setShowEndpoints((prev) => !prev)}
              aria-expanded={showEndpoints}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#DFE3DF] bg-[#F7F8F7] hover:bg-[#EFF1EF] text-[#141916] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45]"
            >
              <ShieldCheck
                className={`w-3.5 h-3.5 ${isLive ? 'text-[#166534]' : 'text-[#92400E]'}`}
                aria-hidden="true"
              />
              <span>{statusText}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#525C56] transition-transform duration-150 ${showEndpoints ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>

        {/* Expandable Endpoint & Scope Inspection Drawer */}
        {showEndpoints && status && (
          <div className="py-3.5 border-b border-[#ECEEEB] bg-[#FAFBF9] -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="flex flex-col gap-1">
                <div className="font-medium text-[#141916]">
                  Truth &amp; Verification MCP
                  <span className="text-[#525C56] font-normal"> · Scope: {status.truthVerification.scope}</span>
                </div>
                <div className="font-mono text-[#525C56] break-all">
                  {status.truthVerification.endpoint}
                </div>
                <div className="text-[#6E7872]">
                  Adapter: {status.truthVerification.mode === 'live_mcp' ? 'Live MCP Streamable HTTP' : 'Sample Preview Adapter (set AXIOMS_API_KEY or OAuth on server for live calls)'}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <div className="font-medium text-[#141916]">
                  SimplyCodes Verified Deals MCP
                  <span className="text-[#525C56] font-normal"> · Scope: {status.dealsResolution.scope}</span>
                </div>
                <div className="font-mono text-[#525C56] break-all">
                  {status.dealsResolution.endpoint}
                </div>
                <div className="text-[#6E7872]">
                  Adapter: {status.dealsResolution.mode === 'live_mcp' ? 'Live MCP Streamable HTTP' : 'Sample Preview Adapter'}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Facial Skin Profile Selector Bar */}
        <div className="py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[#525C56] whitespace-nowrap shrink-0">
              Skin Type
            </span>
            <div
              role="group"
              aria-label="Skin Type"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFF1EF] rounded-lg"
            >
              {SKIN_TYPE_OPTIONS.map((opt) => {
                const active = skinType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSkinTypeChange(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45] ${
                      active
                        ? 'bg-white text-[#141916] shadow-xs border border-[#DFE3DF]'
                        : 'text-[#525C56] hover:text-[#141916] border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[#525C56] whitespace-nowrap shrink-0">
              Primary Goal
            </span>
            <div
              role="group"
              aria-label="Primary Goal"
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFF1EF] rounded-lg"
            >
              {PRIMARY_GOAL_OPTIONS.map((opt) => {
                const active = primaryGoal === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onPrimaryGoalChange(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E45] ${
                      active
                        ? 'bg-white text-[#141916] shadow-xs border border-[#DFE3DF]'
                        : 'text-[#525C56] hover:text-[#141916] border border-transparent'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
