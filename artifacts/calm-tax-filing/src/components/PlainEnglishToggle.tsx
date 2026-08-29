import React, { useState, useEffect } from 'react';
import { BookOpen, Info, X } from 'lucide-react';
import { lookupTaxTerm } from '../lib/taxDictionary';

export const PLAIN_ENGLISH_STORAGE_KEY = 'nivara-plain-english-v1';

export function usePlainEnglish() {
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(PLAIN_ENGLISH_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(PLAIN_ENGLISH_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event('nivara-plain-english-change'));
    } catch {}
  };

  useEffect(() => {
    const sync = () => {
      try {
        setEnabled(localStorage.getItem(PLAIN_ENGLISH_STORAGE_KEY) === 'true');
      } catch {}
    };
    window.addEventListener('nivara-plain-english-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('nivara-plain-english-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return { enabled, toggle, setEnabled };
}

export function PlainEnglishToggle({ className = '' }: { className?: string }) {
  const { enabled, toggle } = usePlainEnglish();

  return (
    <button
      type="button"
      onClick={toggle}
      title={enabled ? 'Simple Language: Active (hover terms for plain explanations)' : 'Enable Simple Language explanations'}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer select-none ${
        enabled
          ? 'border-primary bg-primary/10 text-primary shadow-xs'
          : 'border-border bg-secondary/50 text-muted-foreground hover:bg-secondary hover:text-foreground'
      } ${className}`}
    >
      <BookOpen size={13} className={enabled ? 'text-primary' : 'text-muted-foreground'} />
      <span>Simple Language</span>
      <span className={`ml-0.5 rounded px-1 text-[9px] font-mono uppercase tracking-wider ${
        enabled ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
      }`}>
        {enabled ? 'ON' : 'OFF'}
      </span>
    </button>
  );
}

export function TaxGlossaryTerm({
  term,
  children,
  className = ''
}: {
  term: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const { enabled } = usePlainEnglish();
  const [popoverOpen, setPopoverOpen] = useState(false);
  const entry = lookupTaxTerm(term);

  if (!enabled || !entry) {
    return <>{children || term}</>;
  }

  return (
    <span className="relative inline-block group">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setPopoverOpen(v => !v);
        }}
        onMouseEnter={() => setPopoverOpen(true)}
        onMouseLeave={() => setPopoverOpen(false)}
        className={`inline-flex items-center gap-0.5 border-b border-dotted border-primary/70 text-foreground cursor-help hover:text-primary transition-colors font-medium ${className}`}
        aria-label={`Explain ${entry.title} in plain English`}
      >
        <span>{children || term}</span>
        <Info size={11} className="text-primary/70 inline shrink-0 ml-0.5" />
      </button>

      {popoverOpen && (
        <span
          role="tooltip"
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 rounded-xl border-2 border-primary/30 bg-card p-3 shadow-xl text-left pointer-events-auto animate-in fade-in zoom-in-95 duration-150"
        >
          <span className="flex items-center justify-between gap-1 border-b pb-1.5 mb-1.5">
            <span className="text-[11px] font-bold text-foreground">{entry.title}</span>
            <span className="text-[9px] font-mono uppercase tracking-widest text-primary bg-primary/10 rounded px-1 py-0.2">Plain English</span>
          </span>
          <span className="text-xs text-muted-foreground leading-relaxed block font-normal">
            {entry.simpleExplanation}
          </span>
          {entry.example && (
            <span className="mt-1.5 pt-1.5 border-t border-border/50 text-[10px] text-muted-foreground/80 block italic">
              💡 {entry.example}
            </span>
          )}
          {/* Arrow */}
          <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-card" />
        </span>
      )}
    </span>
  );
}
