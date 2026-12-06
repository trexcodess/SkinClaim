import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface CollapsibleCardProps {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  tooltip?: ReactNode;
  headerExtra?: ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  headerClassName?: string;
  bodyClassName?: string;
  headingLevel?: 'h1' | 'h2' | 'h3' | 'div';
  headingId?: string;
  children: ReactNode;
}

export function CollapsibleCard({
  title,
  subtitle,
  badge,
  tooltip,
  headerExtra,
  defaultOpen = true,
  open: controlledOpen,
  onOpenChange,
  className = 'bg-white border border-[#FDBA74]/80 hover:border-[#FB923C] hover:shadow-md rounded-2xl transition-all duration-150',
  headerClassName = 'px-4 py-4 sm:px-6 sm:py-5',
  bodyClassName = 'px-4 pb-5 pt-0 sm:px-6 sm:pb-6',
  headingLevel = 'h2',
  headingId,
  children,
}: CollapsibleCardProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const contentId = useId();

  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const toggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  const HeadingTag = headingLevel;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      aria-labelledby={headingId}
      className={`min-w-0 ${className}`}
    >
      <div className={`flex items-start sm:items-center justify-between gap-3 ${headerClassName}`}>
        <div className="min-w-0 flex-1 flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <HeadingTag id={headingId} className="min-w-0">
              {title}
            </HeadingTag>
            {tooltip}
            {badge}
          </div>
          {subtitle && <div className="text-xs sm:text-sm text-[#52525B]">{subtitle}</div>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerExtra}
          <button
            type="button"
            onClick={toggle}
            aria-expanded={isOpen}
            aria-controls={contentId}
            aria-label={isOpen ? 'Collapse card' : 'Expand card'}
            className="min-h-[40px] min-w-[40px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center rounded-xl border border-[#FED7AA] bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#9A3412] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id={contentId}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15 }}
            className={bodyClassName}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.section>
  );
}
