import React, { useState } from 'react';
import { Flame, Calendar, X, AlertTriangle, ShieldCheck } from 'lucide-react';

export function DeadlineStreakBanner({
  targetDate = '2026-07-31',
  onDismiss,
  className = ''
}: {
  targetDate?: string;
  onDismiss?: () => void;
  className?: string;
}) {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem('nivara-deadline-banner-dismissed') === 'true';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const calculateDaysRemaining = () => {
    const target = new Date(targetDate).getTime();
    const now = new Date().getTime();
    const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
    return Math.max(0, diffDays);
  };

  const daysRemaining = calculateDaysRemaining();

  // Urgency states: calm (> 30 days), warm (10-30 days), urgent (< 10 days)
  const urgency = daysRemaining <= 10 ? 'urgent' : daysRemaining <= 30 ? 'warm' : 'calm';

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem('nivara-deadline-banner-dismissed', 'true');
    } catch {}
    onDismiss?.();
  };

  return (
    <div
      className={`relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl border transition-all ${
        urgency === 'urgent'
          ? 'bg-amber-500/10 border-amber-500/40 text-amber-900 dark:text-amber-200'
          : urgency === 'warm'
          ? 'bg-primary/10 border-primary/30 text-foreground'
          : 'bg-card border-border text-muted-foreground'
      } ${className}`}
      role="region"
      aria-label="Tax Filing Deadline Notice"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            urgency === 'urgent'
              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 animate-pulse'
              : 'bg-primary/15 text-primary'
          }`}
        >
          {urgency === 'urgent' ? <Flame size={20} /> : <Calendar size={18} />}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-foreground">
              AY 2025-26 Statutory Filing Deadline
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-mono font-bold uppercase ${
                urgency === 'urgent'
                  ? 'bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-500/40'
                  : 'bg-primary/15 text-primary border border-primary/20'
              }`}
            >
              {daysRemaining === 0 ? 'Due Today!' : `${daysRemaining} Days Left`}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">
            {urgency === 'urgent'
              ? '⚡ File before 31 July to prevent late filing fees under Section 234F and interest under Section 234A.'
              : '🛡️ Early filers receive CPC automated refunds up to 4x faster with zero portal traffic queues.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
        <button
          onClick={handleDismiss}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground cursor-pointer transition-colors"
          aria-label="Dismiss deadline banner"
        >
          <X size={15} />
        </button>
      </div>
    </div>
  );
}
