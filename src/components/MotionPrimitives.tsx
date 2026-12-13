import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Clock, AlertCircle, CloudOff } from 'lucide-react';
import { ReportStatus } from '../types';
import { useLanguage } from '../i18n/translations';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

interface CountUpNumberProps {
  value: number;
  suffix?: string;
  className?: string;
}

export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  value,
  suffix = '',
  className = '',
}) => {
  const reducedMotion = usePrefersReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }

    const startVal = prevRef.current;
    const diff = value - startVal;
    if (diff === 0) {
      setDisplay(value);
      return;
    }

    const duration = 450;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(Math.round(startVal + diff * eased));
      if (elapsed < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = value;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reducedMotion]);

  return (
    <span className={`font-mono-num ${className}`}>
      {display}
      {suffix}
    </span>
  );
};

interface StatusLabelProps {
  status: ReportStatus;
  compact?: boolean;
}

export const StatusLabel: React.FC<StatusLabelProps> = ({ status, compact = false }) => {
  const { t } = useLanguage();
  if (status === 'cleaned') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium text-[#15803D] ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.cleaned}</span>
      </span>
    );
  }
  if (status === 'waiting_approval') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-medium text-[#B45309] ${
          compact ? 'text-xs' : 'text-sm'
        }`}
      >
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{t.waitingApproval}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium text-[#DC2626] ${
        compact ? 'text-xs' : 'text-sm'
      }`}
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{t.notCleaned}</span>
    </span>
  );
};

export function getStatusSurfaceClass(status: ReportStatus): string {
  if (status === 'cleaned') return 'bg-[#F0FDF4] border-[#BBF7D0]';
  if (status === 'waiting_approval') return 'bg-[#FFFBEB] border-[#FDE68A]';
  return 'bg-[#FEF2F2] border-[#FECACA]';
}

export const WaitingToUploadBadge: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  const { t } = useLanguage();
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border border-[#BAE6FD] bg-[#F0F9FF] px-2 py-0.5 font-medium text-[#0369A1] whitespace-nowrap ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <CloudOff className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{t.waitingToUpload}</span>
    </span>
  );
};

interface ApprovalCelebrationProps {
  visible: boolean;
  message: string;
}

const CONFETTI_PIECES = [
  { color: '#0F766E', tx: '-60px', rot: '-210deg', left: '24%' },
  { color: '#16A34A', tx: '-28px', rot: '180deg', left: '34%' },
  { color: '#F59E0B', tx: '12px', rot: '-160deg', left: '46%' },
  { color: '#0284C7', tx: '42px', rot: '220deg', left: '58%' },
  { color: '#10B981', tx: '68px', rot: '-260deg', left: '70%' },
  { color: '#F97316', tx: '-42px', rot: '280deg', left: '40%' },
  { color: '#0F766E', tx: '28px', rot: '-190deg', left: '54%' },
  { color: '#22C55E', tx: '-14px', rot: '150deg', left: '64%' },
];

export const ApprovalCelebration: React.FC<ApprovalCelebrationProps> = ({
  visible,
  message,
}) => {
  const { t } = useLanguage();
  const reducedMotion = usePrefersReducedMotion();
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="relative overflow-hidden rounded-2xl border border-[#BBF7D0] bg-[#F0FDF4] p-4 shadow-sm animate-card-up"
    >
      {!reducedMotion && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className="animate-confetti-piece absolute top-2 h-2.5 w-2 rounded-sm"
              style={
                {
                  backgroundColor: piece.color,
                  left: piece.left,
                  '--tx': piece.tx,
                  '--rot': piece.rot,
                  animationDelay: `${idx * 35}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      <div className="relative flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#16A34A] text-white">
          <svg
            viewBox="0 0 24 24"
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path className="animate-tick-draw" d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <div>
          <p className="font-display text-sm font-semibold text-[#14532D]">
            {t.cleanupApproved}
          </p>
          <p className="text-sm text-[#166534]">{message}</p>
        </div>
      </div>
    </div>
  );
};
