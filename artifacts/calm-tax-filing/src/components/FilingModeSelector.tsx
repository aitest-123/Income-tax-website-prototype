import React from 'react';
import { Sparkles, SlidersHorizontal, MessageCircle, ArrowRight, Clock3, ShieldCheck, Zap, CheckCircle2 } from 'lucide-react';
import { FilingSessionController } from './FilingSessionController';
import { Link } from 'wouter';

export function FilingModeSelector({
  onSelectGuided,
  onSelectInterview,
  onSimulateTraffic,
  slotExpiresAt,
  onSlotExpired,
  onExitToDashboard,
  submitted = false,
  onReviseReturn
}: {
  onSelectGuided: () => void;
  onSelectInterview: () => void;
  onSimulateTraffic?: () => void;
  slotExpiresAt?: number | null;
  onSlotExpired?: () => void;
  onExitToDashboard?: () => void;
  submitted?: boolean;
  onReviseReturn?: () => void;
}) {
  return (
    <main className="mx-auto max-w-[850px] px-3.5 sm:px-5 py-5 sm:py-8 md:px-10 md:py-12 space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      {/* Synchronized 10-Min Session Timer and Inactivity Alert */}
      <FilingSessionController
        slotExpiresAt={slotExpiresAt}
        onSlotExpired={onSlotExpired}
        onSimulateTraffic={onSimulateTraffic}
        onExitToDashboard={onExitToDashboard}
      />

      {/* Submitted Status Notice Banner */}
      {submitted && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                ITR for AY 2025-26 Successfully Filed (ACK-2025-948102)
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                Transmission to CPC complete. You can view your filed return in submissions or revise below.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {onReviseReturn && (
              <button
                type="button"
                onClick={onReviseReturn}
                className="text-xs font-bold border border-emerald-500/40 bg-card hover:bg-secondary text-foreground px-3 py-1.5 rounded-xl transition-all cursor-pointer"
              >
                Revise Return u/s 139(5)
              </button>
            )}
            <Link
              href="/submissions"
              className="text-xs font-bold bg-primary text-primary-foreground hover:opacity-90 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
            >
              View in Submissions →
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b pb-6">
        <div className="space-y-1.5 text-center sm:text-left">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 border border-primary/20 px-3 py-0.5 text-xs font-bold text-primary">
            <Sparkles size={13} /> AY 2025-26 Filing Selection
          </span>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">
            Choose your filing experience.
          </h1>
          <p className="text-xs text-muted-foreground max-w-lg leading-relaxed">
            Select how you prefer to file your Income Tax Return. Both flows compile into the exact same statutory ITR-1 schema.
          </p>
        </div>

        {/* Synchronized Waiting Room Queue Button */}
        {onSimulateTraffic && (
          <button
            type="button"
            onClick={onSimulateTraffic}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border bg-secondary/60 hover:bg-secondary px-3.5 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-all shadow-xs cursor-pointer"
            title="Launch Peak Season Waiting Room Queue Simulator"
          >
            <Clock3 size={15} className="text-amber-500" />
            <span>Waiting Room</span>
          </button>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {/* Card 1: Guided Mode (Existing Statutory System) */}
        <div
          onClick={onSelectGuided}
          className="group rounded-2xl sm:rounded-3xl border-2 border-border/80 bg-card p-4 sm:p-6 md:p-8 shadow-sm hover:border-primary/50 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-5 sm:space-y-6"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary group-hover:scale-105 transition-transform">
                <SlidersHorizontal size={22} />
              </div>
              <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold text-muted-foreground border">
                {submitted ? '✓ Filed & Locked' : 'Schedule-by-Schedule'}
              </span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                Guided Mode
              </h2>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                The standard statutory workflow. Walk through individual schedules: Personal Info, Salary & Allowances, Deductions, and Tax Verification with live slab comparisons.
              </p>
            </div>
            <ul className="text-[11px] text-muted-foreground space-y-1.5 border-t pt-3">
              <li className="flex items-center gap-2">✓ Full Form 16 itemized breakdown</li>
              <li className="flex items-center gap-2">✓ Granular Section 80C/80D input fields</li>
              <li className="flex items-center gap-2">✓ Real-time New vs Old regime slab calculation</li>
            </ul>
          </div>

          <button
            type="button"
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-primary/30 bg-primary/5 py-3 text-xs font-bold text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-all cursor-pointer"
          >
            {submitted ? 'View Filed Guided Return →' : 'Start Guided Filing'} <ArrowRight size={14} />
          </button>
        </div>

        {/* Card 2: Ask-Me Mode (QuickChat Interview) */}
        <div
          onClick={onSelectInterview}
          className="group rounded-2xl sm:rounded-3xl border-2 border-primary/40 bg-gradient-to-b from-primary/5 to-card p-4 sm:p-6 md:p-8 shadow-sm hover:border-primary hover:shadow-lg transition-all cursor-pointer flex flex-col justify-between space-y-5 sm:space-y-6 relative overflow-hidden"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground group-hover:scale-105 transition-transform shadow-sm">
                <MessageCircle size={22} />
              </div>
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${submitted ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'}`}>
                {submitted ? '✓ Filed & Locked' : '⚡ Fastest (~3 Mins)'}
              </span>
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground group-hover:text-primary transition-colors">
                Ask-Me Mode (QuickChat)
              </h2>
              <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
                Conversational, one simple question at a time. Smart branching skips irrelevant schedules and compiles your answers directly into review & e-verify.
              </p>
            </div>
            <ul className="text-[11px] text-muted-foreground space-y-1.5 border-t pt-3">
              <li className="flex items-center gap-2">✓ Plain-language yes/no interview</li>
              <li className="flex items-center gap-2">✓ Step progress tracker with instant skips</li>
              <li className="flex items-center gap-2">✓ Integrated Income Breakdown graph & Robinhood celebration</li>
            </ul>
          </div>

          <button
            type="button"
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-xs font-bold text-primary-foreground shadow hover:opacity-95 transition-all cursor-pointer"
          >
            {submitted ? 'View Filed Ask-Me Return →' : 'Start QuickChat Filing'} <Sparkles size={14} />
          </button>
        </div>
      </div>
    </main>
  );
}
