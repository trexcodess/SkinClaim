import { useId, useState } from 'react';
import { ChevronDown, Clock, SearchX, ShieldAlert } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface HonestStateCardProps {
  state: 'rate_capped' | 'rate_limited' | 'merchant_not_found';
  title: string;
  message: string;
  retryAfterSeconds?: number;
  actionLabel?: string;
  onAction?: () => void;
  defaultOpen?: boolean;
}

const STATE_CONFIG = {
  rate_capped: {
    badge: 'rate_capped',
    surface: 'bg-[#FFFBEB] border-[#FCD34D] hover:border-[#F59E0B]',
    badgeClass: 'bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]',
    textClass: 'text-[#78350F]',
    toggleClass: 'border-[#FDE68A] bg-white/80 hover:bg-white text-[#92400E]',
    Icon: ShieldAlert,
  },
  rate_limited: {
    badge: 'rate_limited',
    surface: 'bg-[#EFF6FF] border-[#93C5FD] hover:border-[#3B82F6]',
    badgeClass: 'bg-[#DBEAFE] text-[#1E40AF] border-[#BFDBFE]',
    textClass: 'text-[#1E3A8A]',
    toggleClass: 'border-[#BFDBFE] bg-white/80 hover:bg-white text-[#1E40AF]',
    Icon: Clock,
  },
  merchant_not_found: {
    badge: 'merchant_not_found',
    surface: 'bg-[#FFF1F2] border-[#FECDD3] hover:border-[#FB7185]',
    badgeClass: 'bg-[#FFE4E6] text-[#9F1239] border-[#FECDD3]',
    textClass: 'text-[#881337]',
    toggleClass: 'border-[#FECDD3] bg-white/80 hover:bg-white text-[#9F1239]',
    Icon: SearchX,
  },
};

export function HonestStateCard({
  state,
  title,
  message,
  retryAfterSeconds,
  actionLabel,
  onAction,
  defaultOpen = true,
}: HonestStateCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const contentId = useId();
  const cfg = STATE_CONFIG[state];
  const Icon = cfg.Icon;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      role="status"
      className={`rounded-2xl border p-4 sm:p-5 transition-all duration-150 hover:shadow-md min-w-0 ${cfg.surface}`}
    >
      <div className="flex items-start sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
          <div className={`inline-flex items-center gap-2 text-sm font-bold ${cfg.textClass}`}>
            <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="break-words">{title}</span>
          </div>

          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[11px] font-semibold whitespace-nowrap shrink-0 ${cfg.badgeClass}`}
          >
            {cfg.badge}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          aria-controls={contentId}
          aria-label={isOpen ? `Collapse ${cfg.badge} notice` : `Expand ${cfg.badge} notice`}
          className={`min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-xl border transition-colors shrink-0 ${cfg.toggleClass}`}
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={contentId}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="mt-2.5"
          >
            <p className={`text-sm leading-relaxed ${cfg.textClass}`}>{message}</p>

            {(typeof retryAfterSeconds === 'number' || (actionLabel && onAction)) && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                {typeof retryAfterSeconds === 'number' && (
                  <span className="text-xs font-mono font-semibold text-[#1E40AF] tabular-nums">
                    Suggested wait: ~{retryAfterSeconds}s
                  </span>
                )}
                {actionLabel && onAction && (
                  <button
                    type="button"
                    onClick={onAction}
                    className="min-h-[40px] px-3.5 py-1.5 text-xs font-bold rounded-xl bg-white hover:bg-[#FFF7ED] text-[#18181B] border border-[#CBD5E1] transition-colors whitespace-nowrap shrink-0"
                  >
                    {actionLabel}
                  </button>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
