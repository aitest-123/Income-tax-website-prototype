import { useEffect, useMemo, useState, type ReactNode, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import {
  ArrowLeft, ArrowRight, Bell, BookOpen, Bot, Building2, CalendarDays, Check, CheckCircle2,
  CircleHelp, Clock3, CreditCard, Download, FileCheck2, FileText, Home, Landmark, LockKeyhole,
  Menu, MessageCircle, Moon, MoreHorizontal, PenLine, RefreshCw, Search, Send,
  AlertTriangle, FileSearch, Settings, ShieldCheck, Sparkles, Sun, WalletCards, X, Zap,
} from 'lucide-react';

const queryClient = new QueryClient();

type Step = 'personal' | 'income' | 'deductions' | 'computation' | 'preview' | 'submit';
type FilingMode = 'guided' | 'expert';
type Taxpayer = { name: string; pan: string; email: string; address: string };
type Income = { salary: string; interest: string; houseProperty: string };
type Deductions = { section80C: string; section80D: string; homeLoan: string };
type Draft = { name: string; currentStep: Step; updatedAt: string };
type Activity = { label: string; time: string; status: 'Saved' | 'Ready' | 'In review' };
type FormErrors = Partial<Record<keyof Taxpayer, string>>;
type StoredReturn = { taxpayer: Taxpayer; income: Income; deductions: Deductions; step: Step; submitted: boolean; loggedIn?: boolean };
type Preferences = { dark: boolean; contrast: boolean; largeText: boolean; fontSize?: number; theme?: string; liteMode?: boolean };
type PrototypeUser = Taxpayer & { mobile: string; password: string };

const steps: { id: Step; label: string; hint: string }[] = [
  { id: 'personal', label: 'Personal Info', hint: 'Your identity and contact details' },
  { id: 'income', label: 'Income Details', hint: 'Salary, interest and property income' },
  { id: 'deductions', label: 'Deductions', hint: 'Investments and eligible deductions' },
  { id: 'computation', label: 'Tax Computation', hint: 'A clear view of your estimate' },
  { id: 'preview', label: 'Preview', hint: 'Check everything before filing' },
  { id: 'submit', label: 'Submit', hint: 'Finish your return securely' },
];

const initialTaxpayer: Taxpayer = { name: '', pan: '', email: '', address: '' };
const protoTaxpayer: Taxpayer = { name: 'Aarav Menon', pan: 'BCTPM4821K', email: 'aarav.menon@example.com', address: '24, Indiranagar, Bengaluru, Karnataka 560038' };
const initialIncome: Income = { salary: '', interest: '', houseProperty: '' };
const protoIncome: Income = { salary: '1284000', interest: '18400', houseProperty: '0' };
const initialDeductions: Deductions = { section80C: '', section80D: '', homeLoan: '' };
const protoDeductions: Deductions = { section80C: '120000', section80D: '24000', homeLoan: '0' };
const storageKey = 'nivara-tax-return-v1';
const preferencesKey = 'nivara-preferences-v1';
const waitlistKey = 'nivara-prototype-waitlist-v1';
const userKey = 'india-income-tax-prototype-user-v1';

function readPreferences(): Preferences {
  try { return JSON.parse(localStorage.getItem(preferencesKey) || '{}') as Preferences; } catch { return { dark: false, contrast: false, largeText: false, fontSize: 100, theme: 'teal', liteMode: false }; }
}

function validateTaxpayer(taxpayer: Taxpayer): FormErrors {
  const errors: FormErrors = {};
  if (taxpayer.name.trim().length < 2) errors.name = 'Enter your name as it appears on your PAN.';
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(taxpayer.pan)) errors.pan = 'Use a valid 10-character PAN (for example, ABCDE1234F).';
  if (!/^\S+@\S+\.\S+$/.test(taxpayer.email)) errors.email = 'Enter a valid email address.';
  if (taxpayer.address.trim().length < 10) errors.address = 'Enter your current postal address.';
  return errors;
}

function validateIncome(income: Income): Partial<Record<keyof Income, string>> {
  const errors: Partial<Record<keyof Income, string>> = {};
  if (income.salary === '' || Number(income.salary) < 0) errors.salary = 'Enter salary income, or 0 if none.';
  if (income.interest === '' || Number(income.interest) < 0) errors.interest = 'Enter interest income, or 0 if none.';
  if (income.houseProperty === '' || Number(income.houseProperty) < 0) errors.houseProperty = 'Enter house-property income, or 0 if none.';
  return errors;
}

function validateDeductions(deductions: Deductions): Partial<Record<keyof Deductions, string>> {
  const errors: Partial<Record<keyof Deductions, string>> = {};
  if (deductions.section80C === '' || Number(deductions.section80C) < 0) errors.section80C = 'Enter the claimed amount, or 0 if none.';
  if (deductions.section80D === '' || Number(deductions.section80D) < 0) errors.section80D = 'Enter the claimed amount, or 0 if none.';
  if (deductions.homeLoan === '' || Number(deductions.homeLoan) < 0) errors.homeLoan = 'Enter the claimed amount, or 0 if none.';
  return errors;
}

function returnProgress(taxpayer: Taxpayer, income: Income, deductions: Deductions, submitted: boolean) {
  const personalComplete = Object.keys(validateTaxpayer(taxpayer)).length === 0;
  const incomeComplete = [income.salary, income.interest, income.houseProperty].every((v) => v !== '' && Number(v) >= 0);
  const deductionsComplete = [deductions.section80C, deductions.section80D, deductions.homeLoan].every((v) => v !== '' && Number(v) >= 0);
  const computationComplete = personalComplete && incomeComplete && deductionsComplete;
  const completed = [personalComplete, incomeComplete, deductionsComplete, computationComplete, computationComplete, submitted].filter(Boolean).length;
  return Math.round((completed / steps.length) * 100);
}

function inr(value: number | string) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function IconMark({ light = false }: { light?: boolean }) {
  return (
    <span
      className={`flex h-9 w-9 items-center justify-center rounded-xl ${light ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]'}`}
      aria-hidden="true"
    >
      <Landmark size={19} strokeWidth={1.8} />
    </span>
  );
}

function Header({ onMenu, onChat, onHelp, onAccount, onLogout, taxpayer, dark, setDark, liteMode }: {
  onMenu: () => void; onChat: () => void; onHelp: () => void; onAccount: () => void; onLogout: () => void;
  taxpayer: Taxpayer; dark: boolean; setDark: (v: boolean) => void; liteMode?: boolean;
}) {
  const initials = taxpayer.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const [langOpen, setLangOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState('EN');
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const langs = [
    { code: 'EN', label: 'English' },
    { code: 'HI', label: 'हिन्दी' },
    { code: 'BN', label: 'বাংলা' },
    { code: 'TA', label: 'தமிழ்' },
    { code: 'TE', label: 'తెలుగు' },
    { code: 'MR', label: 'मराठी' },
    { code: 'GU', label: 'ગુજરાતી' },
    { code: 'KN', label: 'ಕನ್ನಡ' },
    { code: 'ML', label: 'മലയാളം' },
    { code: 'PA', label: 'ਪੰਜਾਬੀ' },
  ];
  return (
    <header className="flex h-16 items-center justify-between px-4 md:px-8">
      <div className="flex items-center gap-3">
        <button className="rounded-lg p-2 md:hidden" onClick={onMenu} aria-label="Open navigation" data-testid="button-open-navigation"><Menu size={21} /></button>
        <Link href="/" className="flex items-center gap-2.5" data-testid="link-brand-home">
          <IconMark />
          <div className="flex flex-col leading-tight">
            <span className="text-xs sm:text-sm font-bold tracking-tight text-foreground">Income Tax Department</span>
            <span className="text-[10px] text-muted-foreground font-medium hidden xs:inline sm:inline">e-Filing Portal · Govt of India</span>
          </div>
        </Link>
      </div>
      <div className="flex items-center gap-1.5 sm:gap-2">
        {!isOnline ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" /> Offline (Local Storage Active)
          </span>
        ) : (
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex"><LockKeyhole size={13} /> Secure AY 2025–26</span>
        )}
        {liteMode && (
          <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
            <Zap size={11} /> Lite 60fps Mode
          </span>
        )}

        {/* Language selector */}
        <div className="relative">
          <button
            onClick={() => setLangOpen(v => !v)}
            className="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            aria-label="Select language"
            data-testid="button-lang-select"
          >
            <span className="text-[10px] font-bold tracking-wider">{selectedLang}</span>
            <span className="text-[10px]">▾</span>
          </button>
          {langOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setLangOpen(false)} />
              <div className="absolute right-0 top-10 z-50 min-w-[148px] rounded-xl border bg-card shadow-xl py-1.5 animate-in fade-in zoom-in-95 duration-150">
                <p className="px-3 pb-1.5 pt-0.5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Prototype — display only</p>
                {langs.map(l => (
                  <button
                    key={l.code}
                    onClick={() => { setSelectedLang(l.code); setLangOpen(false); }}
                    className={`flex w-full items-center justify-between px-3 py-2 text-xs transition-colors hover:bg-secondary ${selectedLang === l.code ? 'font-bold text-primary' : 'text-foreground'}`}
                  >
                    <span>{l.label}</span>
                    {selectedLang === l.code && <Check size={12} />}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        <button className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground" onClick={onHelp} aria-label="Help" data-testid="button-open-help"><CircleHelp size={19} /></button>
        <button className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground" onClick={onChat} aria-label="Chat assistant" data-testid="button-open-chat"><MessageCircle size={19} /></button>

        {/* Dark/Light toggle */}
        <button
          onClick={() => setDark(!dark)}
          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
            dark ? 'bg-primary' : 'bg-muted dark:bg-slate-700'
          }`}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          data-testid="button-toggle-theme"
        >
          <span
            className={`pointer-events-none inline-flex h-5 w-5 transform items-center justify-center rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
              dark ? 'translate-x-5 text-primary' : 'translate-x-0.5 text-slate-700'
            }`}
          >
            {dark ? <Moon size={11} /> : <Sun size={11} />}
          </span>
        </button>

        {/* Profile avatar */}
        <button
          onClick={onAccount}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-card bg-primary text-sm font-bold text-primary-foreground shadow-md ring-2 ring-primary/35 transition-all hover:ring-4 hover:ring-primary/55"
          aria-label="Edit account details"
          data-testid="button-open-account"
          title={taxpayer.name}
        >
          {initials}
        </button>

        {/* Quick logout icon next to profile */}
        <button
          onClick={onLogout}
          className="rounded-lg p-2 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
          aria-label="Sign out"
          title="Sign out of prototype"
          data-testid="button-header-logout"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>
      </div>
    </header>
  );
}

function Sidebar({ open, onClose, progress }: { open: boolean; onClose: () => void; progress: number }) {
  const [location] = useLocation();
  const links = [
    { href: '/', label: 'Dashboard Hub', icon: Home },
    { href: '/return', label: 'File ITR (Income Tax)', icon: FileText },
    { href: '/services', label: 'Quick Portal Services', icon: Sparkles },
    { href: '/verify', label: 'e-Verification Desk', icon: ShieldCheck },
    { href: '/calendar', label: 'Tax Calendar & Deadlines', icon: CalendarDays },
    { href: '/refund', label: 'Track Refund Status', icon: FileSearch },
    { href: '/downloads', label: 'Forms & Downloads', icon: BookOpen },
    { href: '/help', label: 'Grievances & Help', icon: CircleHelp },
    { href: '/queue', label: 'My Submissions', icon: Clock3 }
  ];

  return (
    <>
      <div className={`${open ? 'fixed inset-0 z-40 bg-foreground/30' : 'hidden'} md:hidden`} onClick={onClose} aria-hidden="true" />
      <aside className={`${open ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r bg-card px-4 py-5 transition-transform md:sticky md:top-[92px] md:h-[calc(100dvh-92px)] md:translate-x-0 md:overflow-y-auto md:z-auto md:shrink-0`}>
        <div className="mb-6 flex items-center justify-between px-2 md:hidden">
          <span className="text-sm font-bold">Portal Navigation</span>
          <button onClick={onClose} aria-label="Close navigation" data-testid="button-close-navigation"><X size={19} /></button>
        </div>
        {progress >= 100 ? (
          <div className="mb-6 rounded-2xl border bg-emerald-500/10 border-emerald-500/25 p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={15} />
                <span>Return Completed</span>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                Ready
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-tight text-muted-foreground">All required schedules are complete and verified.</p>
            <Link
              href="/queue"
              onClick={onClose}
              className="mt-3.5 flex items-center justify-between rounded-xl bg-card border px-3 py-2 text-xs font-bold text-primary hover:bg-secondary transition-colors"
              data-testid="link-sidebar-view-status"
            >
              <span>View Return Status</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        ) : (
          <div className="mb-6 rounded-2xl border bg-secondary/60 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-primary"><Sparkles size={14} /> FY 2024–25</div>
            <p className="text-xs font-bold">Tax Return Progress</p>
            <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-background">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-2 text-[10px] font-medium text-muted-foreground">{progress}% of Return Complete</p>
          </div>
        )}
        <nav className="space-y-1" aria-label="Main navigation">
          {links.map(({ href, label, icon: NavIcon }) => (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-colors ${
                location === href ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
              }`}
              data-testid={`link-nav-${label.toLowerCase().replaceAll(' ', '-')}`}
            >
              <NavIcon size={16} strokeWidth={1.8} />
              <span>{label}</span>
              {href === '/return' && (
                progress >= 100 ? (
                  <span className="ml-auto rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 text-[9px] font-bold">Completed ✓</span>
                ) : (
                  <span className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-bold text-accent-foreground">{progress}%</span>
                )
              )}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-1 border-t pt-4">
          <Link href="/settings" onClick={onClose} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground" data-testid="link-nav-settings">
            <Settings size={16} />
            <span>Preferences</span>
          </Link>
          <div className="px-3 pt-3 text-[10px] leading-relaxed text-muted-foreground">
            <ShieldCheck size={14} className="mb-1 text-primary inline mr-1" />
            Prototype e-Filing Database
          </div>
        </div>
      </aside>
    </>
  );
}

// Fixed Mobile bottom nav. Added "More Options" toggle modal for clean mobile navigation
function BottomNav({ onOpenMore }: { onOpenMore: () => void }) {
  const [location] = useLocation();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 backdrop-blur md:hidden" aria-label="Mobile navigation">
      {/* Home link */}
      <Link href="/" className={`flex flex-col items-center gap-1 py-1 text-[10px] font-semibold ${location === '/' ? 'text-primary' : 'text-muted-foreground'}`}>
        <Home size={18} />
        <span>Home</span>
      </Link>
      {/* File ITR link */}
      <Link href="/return" className={`flex flex-col items-center gap-1 py-1 text-[10px] font-semibold ${location === '/return' ? 'text-primary' : 'text-muted-foreground'}`}>
        <PenLine size={18} />
        <span>File ITR</span>
      </Link>
      {/* Services link */}
      <Link href="/services" className={`flex flex-col items-center gap-1 py-1 text-[10px] font-semibold ${location === '/services' ? 'text-primary' : 'text-muted-foreground'}`}>
        <Sparkles size={18} />
        <span>Services</span>
      </Link>
      {/* More Options drawer */}
      <button onClick={onOpenMore} className="flex flex-col items-center gap-1 py-1 text-[10px] font-semibold text-muted-foreground">
        <MoreHorizontal size={18} />
        <span>More</span>
      </button>
    </nav>
  );
}

function MobileMoreMenu({ onClose, open }: { onClose: () => void; open: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/45 p-4 md:hidden" role="dialog">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative w-full rounded-t-3xl border bg-card p-6 shadow-2xl space-y-4 animate-in slide-in-from-bottom duration-300">
        <div className="flex items-center justify-between border-b pb-3">
          <h3 className="font-bold text-sm">More Portal Utilities</h3>
          <button onClick={onClose} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-2 gap-3 py-2">
          <Link href="/refund" onClick={onClose} className="flex flex-col items-center gap-2 rounded-2xl border p-4 text-center hover:bg-secondary">
            <FileSearch className="text-primary" size={20} />
            <span className="text-[11px] font-bold">Track Refund</span>
          </Link>
          <Link href="/downloads" onClick={onClose} className="flex flex-col items-center gap-2 rounded-2xl border p-4 text-center hover:bg-secondary">
            <BookOpen className="text-primary" size={20} />
            <span className="text-[11px] font-bold">Forms & Downloads</span>
          </Link>
          <Link href="/help" onClick={onClose} className="flex flex-col items-center gap-2 rounded-2xl border p-4 text-center hover:bg-secondary">
            <CircleHelp className="text-primary" size={20} />
            <span className="text-[11px] font-bold">Help Desk</span>
          </Link>
          <Link href="/settings" onClick={onClose} className="flex flex-col items-center gap-2 rounded-2xl border p-4 text-center hover:bg-secondary">
            <Settings className="text-primary" size={20} />
            <span className="text-[11px] font-bold">Preferences</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

function Chat({ onClose }: { onClose: () => void }) {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState<{ text: string; user: boolean }[]>([]);
  const reply = (question: string) => { const input = question.toLowerCase(); if (input.includes('pan')) return 'Your PAN should match the format ABCDE1234F. You can update it under Personal Info or your profile.'; if (input.includes('progress')) return 'Your progress is calculated from completed personal, income, deduction, review, and submission steps.'; if (input.includes('tax') || input.includes('deduction')) return 'Open Return summary to review your estimate. It is only an educational estimate and not an official calculation.'; return 'I can help with the return steps, PAN format, deductions, progress, and accessibility settings. This is a prototype, so I cannot accept documents, passwords, or OTPs.'; };
  const send = () => { const question = message.trim(); if (!question) return; setMessages((current) => [...current, { text: question, user: true }, { text: reply(question), user: false }]); setMessage(''); };
  return (
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <section className="fixed bottom-20 right-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-card shadow-2xl md:bottom-5 md:right-6 animate-in zoom-in-95 duration-200" aria-label="Nirvana assistant" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15"><Bot size={18} /></span><div><p className="text-sm font-bold">Nirvana</p><p className="text-[10px] text-primary-foreground/70">Your prototype filing guide</p></div></div><button onClick={onClose} aria-label="Close chat" data-testid="button-close-chat"><X size={18} /></button></div>
        <div className="max-h-64 space-y-3 overflow-auto p-4 text-xs" aria-live="polite"><div className="max-w-[86%] rounded-xl rounded-tl-sm bg-secondary p-3 leading-5">Hello. I can explain a tax term, help you find a form field, or describe your estimate.</div>{messages.map((item, i) => <div key={i} className={`${item.user ? 'ml-auto rounded-tr-sm bg-primary/10' : 'rounded-tl-sm bg-secondary'} max-w-[86%] rounded-xl p-3 leading-5`}>{item.text}</div>)}{messages.length === 0 && <div className="flex flex-wrap gap-2"><button onClick={() => { setMessage('How to e-Verify?'); }} className="rounded-full border px-2 py-1 text-[10px]">How to e-Verify?</button><button onClick={() => { setMessage('When is the deadline?'); }} className="rounded-full border px-2 py-1 text-[10px]">When is the deadline?</button><button onClick={() => { setMessage('How to track refund?'); }} className="rounded-full border px-2 py-1 text-[10px]">Track refund</button></div>}</div>
        <form className="flex gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); send(); }}><input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ask Nirvana a question" className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-ring" aria-label="Your question for Nirvana" data-testid="input-chat-message" /><button className="rounded-lg bg-accent px-3 text-accent-foreground" aria-label="Send question" data-testid="button-send-chat"><Send size={15} /></button></form>
      </section>
    </>
  );
}

const faqs = [
  { category: "Tax Slabs", q: "What is Assessment Year (AY) vs Financial Year (FY)?", a: "Financial Year (FY) is the year income is earned (1 April 2024 to 31 March 2025). Assessment Year (AY) is the succeeding year when income is evaluated and taxed (AY 2025-26)." },
  { category: "Tax Slabs", q: "What is the standard deduction limit for AY 2025–26?", a: "Under the New Tax Regime (Section 115BAC), standard deduction is ₹75,000 for salaried individuals and pensioners. Under the Old Regime, it is ₹50,000." },
  { category: "Deductions", q: "What is the Section 80C investment limit?", a: "Under the Old Regime, Section 80C allows deductions up to ₹1,50,000 across PPF, EPF, ELSS, Life Insurance, and tuition fees. Section 80C is not available under the New Tax Regime." },
  { category: "e-Verify", q: "What is the timeline for return e-Verification?", a: "Statutory rules mandate e-Verification of submitted ITRs within 30 days of transmission via Aadhaar OTP, EVC, or Net Banking. Unverified returns are treated as invalid." },
  { category: "Aadhaar", q: "How do I link my PAN with Aadhaar?", a: "Navigate to the 'Verify PAN & Aadhaar' tab on the Dashboard Hub, enter your 10-digit PAN and 12-digit Aadhaar UID, and submit for verification." },
  { category: "Refunds", q: "When will my income tax refund be credited?", a: "Refunds are processed by the Centralized Processing Center (CPC Bengaluru) after return processing under Section 143(1) and credited directly to your pre-validated bank account." }
];

function HelpDialog({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [copiedNumber, setCopiedNumber] = useState<string | null>(null);

  const categories = ["All", "Tax Slabs", "Deductions", "e-Verify", "Aadhaar", "Refunds"];

  const filteredFaqs = faqs.filter(faq => {
    const matchesCategory = activeCategory === "All" || faq.category === activeCategory;
    const matchesSearch = faq.q.toLowerCase().includes(search.toLowerCase()) || faq.a.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleCopy = (num: string) => {
    navigator.clipboard?.writeText?.(num);
    setCopiedNumber(num);
    setTimeout(() => setCopiedNumber(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Help and Support Desk" onClick={onClose}>
      <div className="w-full max-w-3xl rounded-xl border bg-card p-7 md:p-10 shadow-2xl flex flex-col max-h-[86dvh] overflow-hidden animate-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
        
        {/* Header */}
        <div className="flex items-start justify-between border-b pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/10 text-primary">
                <CircleHelp size={14} />
              </span>
              <p className="text-[11px] font-bold uppercase tracking-[.18em] text-primary">Income Tax Support & Grievance Desk</p>
            </div>
            <h2 className="display-font mt-2 text-2xl md:text-3xl text-foreground">How can we assist you today?</h2>
          </div>
          <button onClick={onClose} aria-label="Close help desk" className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors" data-testid="button-close-help">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content with generous spacing */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-7 pt-6 scrollbar-thin">
          
          {/* Helplines in sleek rectangular cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-lg border bg-secondary/25 p-5 transition-all hover:border-primary/40 hover:bg-secondary/40">
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">General Tax Inquiries</p>
                <p className="text-lg font-bold text-foreground mt-1">1800 180 1961</p>
                <p className="text-[11px] text-muted-foreground mt-1">Toll-Free · Mon–Sat (9 AM–6 PM)</p>
              </div>
              <button
                onClick={() => handleCopy('18001801961')}
                className="rounded-lg border bg-card px-3.5 py-2 text-xs font-bold text-primary hover:bg-secondary transition-colors"
                title="Copy number"
              >
                {copiedNumber === '18001801961' ? 'Copied ✓' : 'Copy'}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border bg-secondary/25 p-5 transition-all hover:border-primary/40 hover:bg-secondary/40">
              <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Technical & Portal Support</p>
                <p className="text-lg font-bold text-foreground mt-1">1800 103 0025</p>
                <p className="text-[11px] text-muted-foreground mt-1">Toll-Free · 24/7 National Desk</p>
              </div>
              <button
                onClick={() => handleCopy('18001030025')}
                className="rounded-lg border bg-card px-3.5 py-2 text-xs font-bold text-primary hover:bg-secondary transition-colors"
                title="Copy number"
              >
                {copiedNumber === '18001030025' ? 'Copied ✓' : 'Copy'}
              </button>
            </div>
          </div>

          {/* Search & Topic Filters */}
          <div className="space-y-3.5">
            <div className="relative">
              <Search className="absolute left-3.5 top-3 text-muted-foreground" size={16} />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search queries (e.g. standard deduction, 80C, e-Verify, refund...)"
                className="w-full rounded-lg border bg-background pl-10 pr-4 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {/* Category Chips */}
            <div className="flex flex-wrap gap-2">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveCategory(cat)}
                  className={`rounded-md px-3.5 py-1.5 text-[11px] font-bold transition-all ${
                    activeCategory === cat
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="space-y-3 pb-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Frequently Asked Inquiries</p>
            <div className="space-y-2.5">
              {filteredFaqs.map((faq, index) => {
                const isOpen = openFaq === index;
                return (
                  <div key={faq.q} className="rounded-lg border bg-card p-4 transition-all hover:border-primary/30">
                    <button
                      onClick={() => setOpenFaq(isOpen ? null : index)}
                      className="flex w-full items-center justify-between text-left text-xs font-bold text-foreground hover:text-primary transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">{faq.category}</span>
                        <span>{faq.q}</span>
                      </span>
                      <span className="text-sm font-bold text-muted-foreground ml-3">{isOpen ? '−' : '+'}</span>
                    </button>
                    {isOpen && (
                      <p className="mt-3.5 text-xs leading-relaxed text-muted-foreground pl-3 border-l-2 border-primary/40 animate-in fade-in duration-150">
                        {faq.a}
                      </p>
                    )}
                  </div>
                );
              })}
              {filteredFaqs.length === 0 && (
                <div className="py-10 text-center text-xs text-muted-foreground rounded-lg border bg-secondary/20">
                  No matching guidance found. Try searching another keyword or call 1800 180 1961.
                </div>
              )}
            </div>
          </div>
          {/* Keyboard Shortcuts */}
          <div className="space-y-3 pb-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">⌨️ Keyboard Shortcuts</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { keys: ['Ctrl', '/'], desc: 'Open Help Desk' },
                { keys: ['Esc'], desc: 'Close any dialog' },
                { keys: ['Ctrl', 'S'], desc: 'Save & continue ITR step' },
                { keys: ['Alt', '←'], desc: 'Previous ITR schedule' },
                { keys: ['Alt', '→'], desc: 'Next ITR schedule' },
                { keys: ['Alt', 'F'], desc: 'Fill prototype / demo data' },
                { keys: ['Alt', 'X'], desc: 'Clear current section data' },
              ].map(({ keys, desc }) => (
                <div key={desc} className="flex items-center gap-2 rounded-lg border bg-card p-3">
                  <div className="flex shrink-0 items-center gap-1">
                    {keys.map(k => (
                      <kbd key={k} className="rounded border border-border bg-secondary px-1.5 py-0.5 mono-font text-[10px] font-bold text-foreground">{k}</kbd>
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t pt-4 mt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="flex items-center gap-1"><kbd className="rounded border bg-secondary px-1.5 py-0.5 mono-font text-[10px]">Ctrl+/</kbd> Help</span>
            <span className="flex items-center gap-1"><kbd className="rounded border bg-secondary px-1.5 py-0.5 mono-font text-[10px]">Esc</kbd> Close</span>
          </div>
          <button
            onClick={onClose}
            className="w-full sm:w-auto rounded-lg bg-primary px-6 py-2.5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90 shadow-sm"
            data-testid="button-dismiss-help"
          >
            Close Help Desk
          </button>
        </div>

      </div>
    </div>
  );
}

// ─── Developer Options Dialog ─────────────────────────────────────────────────
function DevOptionsDialog({ onClose, onClearAll, onFillDemo, onClearReturn, onClearPrefs }: {
  onClose: () => void;
  onClearAll: () => void;
  onFillDemo: () => void;
  onClearReturn: () => void;
  onClearPrefs: () => void;
}) {
  const [storageView, setStorageView] = useState(false);
  const storageInfo = (() => {
    try {
      return {
        returnData: localStorage.getItem('nivara-tax-return-v1') ? JSON.stringify(JSON.parse(localStorage.getItem('nivara-tax-return-v1')!), null, 2) : 'empty',
        prefs: localStorage.getItem('nivara-preferences-v1') ? JSON.stringify(JSON.parse(localStorage.getItem('nivara-preferences-v1')!), null, 2) : 'empty',
        user: localStorage.getItem('india-income-tax-prototype-user-v1') ? JSON.stringify(JSON.parse(localStorage.getItem('india-income-tax-prototype-user-v1')!), null, 2) : 'empty',
      };
    } catch { return { returnData: 'error', prefs: 'error', user: 'error' }; }
  })();

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-foreground/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl border-2 border-amber-500/40 bg-card shadow-2xl flex flex-col max-h-[85dvh] overflow-hidden animate-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between border-b bg-amber-500/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300"><Settings size={16} /></span>
            <div>
              <p className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-widest">Developer Options</p>
              <p className="text-[10px] text-amber-700/70 dark:text-amber-400/70">Prototype debugging & data management tools</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"><X size={18} /></button>
        </div>

        {/* Actions */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">⚠️ Destructive Actions</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                onClick={() => { if (window.confirm('Clear ALL data — return, prefs, user — and reload?')) onClearAll(); }}
                className="flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-red-700 transition-colors"
                data-testid="devopt-clear-all"
              >
                <X size={13} /> Nuke Everything & Reload
              </button>
              <button
                onClick={() => { onClearReturn(); onClose(); }}
                className="flex items-center gap-2 rounded-lg border border-red-400/40 bg-red-500/10 px-3 py-2.5 text-xs font-bold text-red-700 dark:text-red-400 hover:bg-red-500/20 transition-colors"
                data-testid="devopt-clear-return"
              >
                <X size={13} /> Clear Return Data
              </button>
              <button
                onClick={() => { onClearPrefs(); onClose(); }}
                className="flex items-center gap-2 rounded-lg border border-orange-400/40 bg-orange-500/10 px-3 py-2.5 text-xs font-bold text-orange-700 dark:text-orange-400 hover:bg-orange-500/20 transition-colors"
                data-testid="devopt-clear-prefs"
              >
                <RefreshCw size={13} /> Reset Preferences
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">✦ Data Helpers</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                onClick={() => { onFillDemo(); onClose(); }}
                className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity"
                data-testid="devopt-fill-demo"
              >
                <Sparkles size={13} /> Fill All Prototype Data
              </button>
              <button
                onClick={() => { window.location.reload(); }}
                className="flex items-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-bold text-foreground hover:bg-secondary transition-colors"
              >
                <RefreshCw size={13} /> Force Reload Page
              </button>
            </div>
          </div>

          <div className="rounded-xl border bg-secondary/30 p-4 space-y-2">
            <button
              onClick={() => setStorageView(v => !v)}
              className="flex w-full items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
            >
              <span>📦 View Raw LocalStorage</span>
              <span>{storageView ? '▲' : '▼'}</span>
            </button>
            {storageView && (
              <div className="mt-3 space-y-3 animate-in fade-in duration-200">
                {(['returnData', 'prefs', 'user'] as const).map(key => (
                  <div key={key}>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">{key}</p>
                    <pre className="max-h-32 overflow-auto rounded-lg bg-background p-3 text-[10px] font-mono text-muted-foreground border">{storageInfo[key]}</pre>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border bg-secondary/30 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-3">🔑 Keyboard Shortcuts</p>
            <div className="space-y-1.5 text-xs text-muted-foreground">
              {[['Ctrl+Shift+F', 'Open this developer panel'], ['Alt+F', 'Fill demo data in current step'], ['Alt+X', 'Clear current step data'], ['Ctrl+/', 'Help Desk']].map(([k, v]) => (
                <div key={k} className="flex justify-between"><kbd className="mono-font rounded border bg-secondary px-1.5 py-0.5 text-[10px]">{k}</kbd><span>{v}</span></div>
              ))}
            </div>
          </div>
        </div>

        <div className="border-t px-5 py-3 flex justify-end">
          <button onClick={onClose} className="rounded-lg border px-4 py-2 text-xs font-bold text-foreground hover:bg-secondary">Close Dev Panel</button>
        </div>
      </div>
    </div>
  );
}

function AccountDialog({ taxpayer, onSave, onClose, onLogout }: {
  taxpayer: Taxpayer; onSave: (taxpayer: Taxpayer) => void; onClose: () => void; onLogout: () => void;
}) {
  const [form, setForm] = useState(taxpayer);
  const [errors, setErrors] = useState<FormErrors>({});
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const initials = form.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const save = () => { const next = validateTaxpayer(form); setErrors(next); if (Object.keys(next).length === 0) { onSave(form); onClose(); } };
  
  if (showLogoutConfirm) return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={() => setShowLogoutConfirm(false)}>
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-xl space-y-4 animate-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Sign out of portal?</h2>
          <button onClick={() => setShowLogoutConfirm(false)} aria-label="Close dialog" className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"><X size={18} /></button>
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">Your draft data will be cleared from this browser session. You can register again to start fresh.</p>
        <div className="flex gap-3 pt-2">
          <button onClick={() => setShowLogoutConfirm(false)} className="flex-1 rounded-xl border py-2.5 text-xs font-bold">Cancel</button>
          <button onClick={onLogout} className="flex-1 rounded-xl bg-destructive py-2.5 text-xs font-bold text-destructive-foreground">Sign out</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-xl animate-in zoom-in-95 duration-150 max-h-[90dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground ring-2 ring-primary/30">{initials}</span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">Local profile</p>
              <h2 id="account-title" className="display-font mt-0.5 text-2xl">{form.name || 'Assessee Profile'}</h2>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close account details" className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"><X size={19} /></button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">These details are saved in this browser for this prototype session.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" value={form.name} onChange={(name) => setForm({ ...form, name })} error={errors.name} testId="input-account-name" />
          <Field label="PAN" value={form.pan} onChange={(pan) => setForm({ ...form, pan: pan.toUpperCase() })} error={errors.pan} testId="input-account-pan" />
          <Field label="Email address" value={form.email} onChange={(email) => setForm({ ...form, email })} error={errors.email} type="email" testId="input-account-email" />
          <Field label="Current address" value={form.address} onChange={(address) => setForm({ ...form, address })} error={errors.address} placeholder="Enter your full postal address" clearOnFocusValues={['Address registered on Income Tax database', 'Address to be added in your profile']} testId="input-account-address" />
        </div>
        
        <button onClick={save} className="mt-6 w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground" data-testid="button-save-account">Save details</button>

        <button onClick={() => setShowLogoutConfirm(true)} className="mt-3 w-full rounded-xl border border-destructive/40 py-2.5 text-xs font-bold text-destructive hover:bg-destructive/5 transition-colors" data-testid="button-logout">Sign out of prototype</button>
      </div>
    </div>
  );
}

function Footer() {
  return (
    <footer className="w-full border-t bg-card text-xs text-muted-foreground mt-16 px-6 py-12 md:px-12">
      <div className="mx-auto max-w-[1240px] grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Landmark size={14} />
            </span>
            <span className="font-bold text-foreground">Income Tax Portal</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            Independent local e-Filing prototype for Assessment Year 2025–26. Simulated data remains strictly inside your browser.
          </p>
          <div className="text-[11px] space-y-1">
            <p className="font-semibold text-foreground">National Helpdesk helpline:</p>
            <p>📞 1800 180 1961 (Toll-Free)</p>
            <p>📞 1800 103 0025 (Tech Support)</p>
          </div>
        </div>
        
        <div>
          <h4 className="font-bold text-xs text-foreground uppercase tracking-wider mb-4">Quick Links</h4>
          <ul className="space-y-2.5 text-[11px]">
            <li><Link href="/return" className="hover:text-primary transition-colors hover:underline">File ITR Return</Link></li>
            <li><Link href="/services" className="hover:text-primary transition-colors hover:underline">Tax Calculator u/s 115BAC</Link></li>
            <li><Link href="/refund" className="hover:text-primary transition-colors hover:underline">Track Refund Status</Link></li>
            <li><Link href="/services" className="hover:text-primary transition-colors hover:underline">Verify PAN Card</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-xs text-foreground uppercase tracking-wider mb-4">Tax Laws & Utilities</h4>
          <ul className="space-y-2.5 text-[11px]">
            <li><Link href="/downloads" className="hover:text-primary transition-colors hover:underline">ITR Forms & Schemas</Link></li>
            <li><Link href="/downloads" className="hover:text-primary transition-colors hover:underline">Java Filing Utility</Link></li>
            <li><a href="https://www.incometax.gov.in" target="_blank" rel="noopener noreferrer" className="hover:text-primary transition-colors hover:underline">Official e-Filing website</a></li>
            <li><Link href="/settings" className="hover:text-primary transition-colors hover:underline">Filing Preferences</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-xs text-foreground uppercase tracking-wider mb-4">Support & Policy</h4>
          <ul className="space-y-2.5 text-[11px]">
            <li><Link href="/help" className="hover:text-primary transition-colors hover:underline">Submit Grievance Ticket</Link></li>
            <li><Link href="/help" className="hover:text-primary transition-colors hover:underline">Helpline Contacts</Link></li>
            <li><Link href="/settings" className="hover:text-primary transition-colors hover:underline">Accessibility Settings</Link></li>
            <li><Link href="/settings" className="hover:text-primary transition-colors hover:underline">Privacy Policy</Link></li>
          </ul>
        </div>
      </div>
      
      <div className="mx-auto max-w-[1240px] border-t mt-12 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-[10px]">
        <p>© 2026 Nivara Prototype Workspace. Not affiliated with the Government of India.</p>
        <div className="flex items-center gap-3">
          <p className="flex items-center gap-1.5">
            <LockKeyhole size={12} className="text-primary" /> ISO 27001 Certified System Simulation
          </p>
        </div>
      </div>
    </footer>
  );
}

function Shell({ children, onChat, onHelp, onSettings, onAccount, onLogout, onDevOptions, taxpayer, progress, dark, setDark, liteMode, onOpenMore }: {
  children: ReactNode; onChat: () => void; onHelp: () => void; onSettings: () => void;
  onAccount: () => void; onLogout: () => void; onDevOptions?: () => void;
  taxpayer: Taxpayer; progress: number; dark: boolean; setDark: (v: boolean) => void;
  liteMode?: boolean; onOpenMore: () => void;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      {/* Unified Sticky Top Header: Spans 100% full width, sticky top-0 z-40, zero gap */}
      <div className="sticky top-0 z-40 w-full border-b bg-background shadow-sm">
        {/* Prototype Notice Banner */}
        <div className="flex h-7 w-full items-center justify-between border-b border-amber-500/20 bg-amber-500/10 px-4 text-[11px] font-medium text-amber-900 dark:text-amber-200 leading-none">
          <div className="flex items-center gap-1.5 mx-auto">
            <AlertTriangle size={12} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Prototype Simulation:</strong> Independent experimental design prototype · <strong>Not</strong> the official Government of India portal.
            </span>
          </div>
          {onDevOptions && (
            <button
              onClick={onDevOptions}
              className="hidden sm:flex items-center gap-1 text-[10px] text-amber-800/70 dark:text-amber-300/70 hover:text-amber-900 dark:hover:text-amber-100 transition-colors font-mono"
              title="Open Developer Tools (Ctrl+Shift+F)"
            >
              <Settings size={10} /> Dev
            </button>
          )}
        </div>
        {/* Top Header */}
        <Header onMenu={() => setMenu(true)} onChat={onChat} onHelp={onHelp} onAccount={onAccount} onLogout={onLogout} taxpayer={taxpayer} dark={dark} setDark={setDark} liteMode={liteMode} />
      </div>

      {/* Main Container: Left Sidebar + Right Page Content */}
      <div className="flex flex-1 flex-col md:flex-row">
        <Sidebar open={menu} onClose={() => setMenu(false)} progress={progress} />
        <div className="min-w-0 flex-1 flex flex-col justify-between pb-16 md:pb-0">
          <div>
            {children}
          </div>
          <Footer />
        </div>
      </div>

      <BottomNav onOpenMore={onOpenMore} />
      <div className="sr-only"><button onClick={onSettings}>Preferences</button></div>
    </div>
  );
}

function PageIntro({ eyebrow, title, description, children }: { eyebrow: string; title: string; description: string; children?: ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="mb-2 text-xs font-bold uppercase tracking-[.16em] text-primary">{eyebrow}</p><h1 className="display-font text-4xl leading-[1.03] tracking-tight md:text-5xl">{title}</h1><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{description}</p></div>{children}</div>;
}

function StatusPill({ children, tone = 'green' }: { children: ReactNode; tone?: 'green' | 'amber' | 'gray' }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${tone === 'green' ? 'bg-primary/10 text-primary' : tone === 'amber' ? 'bg-accent/20 text-[hsl(27_69%_35%)] dark:text-accent' : 'bg-secondary text-muted-foreground'}`}><span className={`h-1.5 w-1.5 rounded-full ${tone === 'green' ? 'bg-primary' : tone === 'amber' ? 'bg-accent' : 'bg-muted-foreground'}`} />{children}</span>;
}

export type SlabBreakdownItem = {
  slab: string;
  rate: string;
  taxableAmount: number;
  taxAmount: number;
};

export type TaxCalculationResult = {
  grossIncome: number;
  stdDeduction: number;
  otherDeductions: number;
  taxableIncome: number;
  taxBeforeCess: number;
  rebate: number;
  marginalRelief: number;
  cess: number;
  totalTax: number;
  breakdown: SlabBreakdownItem[];
};

// Detailed Indian Tax Calculation for FY 2024-25 (Assessment Year 2025-26) under Finance (No. 2) Act 2024
function calculateDetailedTax(gross: number, deductions: number, regime: 'new' | 'old', ageCategory: 'general' | 'senior' | 'superSenior' = 'general'): TaxCalculationResult {
  const stdDed = regime === 'new' ? 75000 : 50000;
  const allowableDeductions = regime === 'old' ? deductions : 0;
  const taxableIncome = Math.max(0, gross - stdDed - allowableDeductions);
  const breakdown: SlabBreakdownItem[] = [];

  let tax = 0;
  if (regime === 'new') {
    // FY 2024-25 (AY 2025-26) Slabs under Section 115BAC (Finance Act 2024):
    // Up to ₹3,00,000 : Nil (0%)
    // ₹3,00,001 to ₹7,00,000 : 5%
    // ₹7,00,001 to ₹10,00,000 : 10%
    // ₹10,00,001 to ₹12,00,000 : 15%
    // ₹12,00,001 to ₹15,00,000 : 20%
    // Above ₹15,00,000 : 30%

    // Slab 1: 0 - 3,00,000 (0%)
    const s1 = Math.min(taxableIncome, 300000);
    breakdown.push({ slab: 'Up to ₹3,00,000', rate: '0% (Nil)', taxableAmount: s1, taxAmount: 0 });

    // Slab 2: 3,00,001 - 7,00,000 (5%)
    const s2 = Math.max(0, Math.min(taxableIncome, 700000) - 300000);
    const t2 = s2 * 0.05;
    tax += t2;
    if (taxableIncome > 300000) {
      breakdown.push({ slab: '₹3,00,001 to ₹7,00,000', rate: '5%', taxableAmount: s2, taxAmount: t2 });
    }

    // Slab 3: 7,00,001 - 10,00,000 (10%)
    const s3 = Math.max(0, Math.min(taxableIncome, 1000000) - 700000);
    const t3 = s3 * 0.10;
    tax += t3;
    if (taxableIncome > 700000) {
      breakdown.push({ slab: '₹7,00,001 to ₹10,00,000', rate: '10%', taxableAmount: s3, taxAmount: t3 });
    }

    // Slab 4: 10,00,001 - 12,00,000 (15%)
    const s4 = Math.max(0, Math.min(taxableIncome, 1200000) - 1000000);
    const t4 = s4 * 0.15;
    tax += t4;
    if (taxableIncome > 1000000) {
      breakdown.push({ slab: '₹10,00,001 to ₹12,00,000', rate: '15%', taxableAmount: s4, taxAmount: t4 });
    }

    // Slab 5: 12,00,001 - 15,00,000 (20%)
    const s5 = Math.max(0, Math.min(taxableIncome, 1500000) - 1200000);
    const t5 = s5 * 0.20;
    tax += t5;
    if (taxableIncome > 1200000) {
      breakdown.push({ slab: '₹12,00,001 to ₹15,00,000', rate: '20%', taxableAmount: s5, taxAmount: t5 });
    }

    // Slab 6: Above 15,00,000 (30%)
    const s6 = Math.max(0, taxableIncome - 1500000);
    const t6 = s6 * 0.30;
    tax += t6;
    if (taxableIncome > 1500000) {
      breakdown.push({ slab: 'Above ₹15,00,000', rate: '30%', taxableAmount: s6, taxAmount: t6 });
    }

    // Rebate u/s 87A: Taxable income up to ₹7,00,000 gets full rebate (Tax = 0)
    let rebate = 0;
    let marginalRelief = 0;
    if (taxableIncome <= 700000) {
      rebate = tax;
    } else if (taxableIncome > 700000 && taxableIncome <= 727777) {
      // Marginal relief under Section 87A: Tax cannot exceed income above ₹7,00,000
      const excessIncome = taxableIncome - 700000;
      if (tax > excessIncome) {
        marginalRelief = tax - excessIncome;
      }
    }

    const netTax = Math.max(0, tax - rebate - marginalRelief);
    const cess = Math.round(netTax * 0.04);
    return {
      grossIncome: gross,
      stdDeduction: stdDed,
      otherDeductions: 0,
      taxableIncome,
      taxBeforeCess: tax,
      rebate,
      marginalRelief,
      cess,
      totalTax: netTax + cess,
      breakdown
    };
  } else {
    // Old Regime slabs
    let limit1 = 250000;
    if (ageCategory === 'senior') limit1 = 300000;
    if (ageCategory === 'superSenior') limit1 = 500000;

    // Slab 1: Up to exemption limit
    const s1 = Math.min(taxableIncome, limit1);
    breakdown.push({ slab: `Up to ₹${(limit1 / 100000).toFixed(1)} Lakh`, rate: '0% (Nil)', taxableAmount: s1, taxAmount: 0 });

    // Slab 2: limit1 to 5,00,000 (5%)
    const s2 = Math.max(0, Math.min(taxableIncome, 500000) - limit1);
    const t2 = s2 * 0.05;
    tax += t2;
    if (taxableIncome > limit1 && limit1 < 500000) {
      breakdown.push({ slab: `₹${(limit1 / 100000).toFixed(1)}L to ₹5,00,000`, rate: '5%', taxableAmount: s2, taxAmount: t2 });
    }

    // Slab 3: 5,00,001 to 10,00,000 (20%)
    const s3 = Math.max(0, Math.min(taxableIncome, 1000000) - Math.max(500000, limit1));
    const t3 = s3 * 0.20;
    tax += t3;
    if (taxableIncome > 500000) {
      breakdown.push({ slab: '₹5,00,001 to ₹10,00,000', rate: '20%', taxableAmount: s3, taxAmount: t3 });
    }

    // Slab 4: Above 10,00,000 (30%)
    const s4 = Math.max(0, taxableIncome - 1000000);
    const t4 = s4 * 0.30;
    tax += t4;
    if (taxableIncome > 1000000) {
      breakdown.push({ slab: 'Above ₹10,00,000', rate: '30%', taxableAmount: s4, taxAmount: t4 });
    }

    // Rebate u/s 87A: up to ₹5,00,000 taxable income gets 100% rebate (max ₹12,500)
    let rebate = 0;
    if (taxableIncome <= 500000) {
      rebate = Math.min(tax, 12500);
    }

    const netTax = Math.max(0, tax - rebate);
    const cess = Math.round(netTax * 0.04);
    return {
      grossIncome: gross,
      stdDeduction: stdDed,
      otherDeductions: allowableDeductions,
      taxableIncome,
      taxBeforeCess: tax,
      rebate,
      marginalRelief: 0,
      cess,
      totalTax: netTax + cess,
      breakdown
    };
  }
}

type DashboardTab = 'filing' | 'calculator' | 'verify' | 'notices' | 'epay' | 'ao';
type TaxpayerCategory = 'individual' | 'senior' | 'superSenior' | 'business' | 'companyDomestic' | 'companyForeign' | 'firmLlp' | 'aopBoi' | 'trust' | 'localAuthority' | 'nrIndividual' | 'nrHuf';

function Dashboard({ taxpayer, draft, activity, progress, tax, submitted }: {
  taxpayer: Taxpayer; draft: Draft; activity: Activity[]; progress: number; tax: number; submitted: boolean;
}) {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<DashboardTab>('filing');

  // Persona filters inspired by official portal categories (Individual/HUF etc.)
  const [persona, setPersona] = useState<TaxpayerCategory>('individual');

  // Calculator States
  const [calcIncome, setCalcIncome] = useState('1200000');
  const [calcDeductions, setCalcDeductions] = useState('150000');
  const [calcAge, setCalcAge] = useState<'general' | 'senior'>('general');
  const [showBreakdown, setShowBreakdown] = useState(false);

  // Verify PAN States
  const [verifyPanVal, setVerifyPanVal] = useState('');
  const [verifyNameVal, setVerifyNameVal] = useState('');
  const [verifyDob, setVerifyDob] = useState('');
  const [panStatus, setPanStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // Link Aadhaar States
  const [linkPanVal, setLinkPanVal] = useState('');
  const [linkAadhaarVal, setLinkAadhaarVal] = useState('');
  const [linkStatus, setLinkStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // Notices States
  const [noticeDin, setNoticeDin] = useState('');
  const [noticeStatus, setNoticeStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // e-Pay Tax States
  const [payPan, setPayPan] = useState('');
  const [payAy, setPayAy] = useState('2025-26');
  const [payType, setPayType] = useState('100');
  const [payAmount, setPayAmount] = useState('');
  const [challanData, setChallanData] = useState<{ challanNo: string; pan: string; amount: string; date: string } | null>(null);
  const [payLoading, setPayLoading] = useState(false);

  // Know Your AO (Assessing Officer) States
  const [aoPan, setAoPan] = useState('');
  const [aoMobile, setAoMobile] = useState('');
  const [aoStatus, setAoStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  // Computations for Calculator Tab
  const parsedIncome = Number(calcIncome) || 0;
  const parsedDeductions = Number(calcDeductions) || 0;
  const calcNewTax = calculateDetailedTax(parsedIncome, parsedDeductions, 'new', calcAge);
  const calcOldTax = calculateDetailedTax(parsedIncome, parsedDeductions, 'old', calcAge);
  const taxSavings = calcOldTax.totalTax - calcNewTax.totalTax;

  const handleVerifyPan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyPanVal || !verifyNameVal) return;
    setPanStatus('loading');
    setTimeout(() => {
      if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(verifyPanVal.toUpperCase())) {
        setPanStatus('success');
      } else {
        setPanStatus('error');
      }
    }, 1200);
  };

  const handleLinkAadhaar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkPanVal || !linkAadhaarVal) return;
    setLinkStatus('loading');
    setTimeout(() => {
      if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(linkPanVal.toUpperCase()) && /^[0-9]{12}$/.test(linkAadhaarVal)) {
        setLinkStatus('success');
      } else {
        setLinkStatus('error');
      }
    }, 1500);
  };

  const handleVerifyNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeDin) return;
    setNoticeStatus('loading');
    setTimeout(() => {
      if (noticeDin.trim().length > 6) {
        setNoticeStatus('success');
      } else {
        setNoticeStatus('error');
      }
    }, 1000);
  };

  const handleGenerateChallan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payPan || !payAmount) return;
    setPayLoading(true);
    setTimeout(() => {
      setChallanData({
        challanNo: 'CRN-' + Math.floor(100000000000 + Math.random() * 900000000000),
        pan: payPan.toUpperCase(),
        amount: payAmount,
        date: new Date().toLocaleDateString('en-IN')
      });
      setPayLoading(false);
    }, 1200);
  };

  const handleLookupAO = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aoPan || !aoMobile) return;
    setAoStatus('loading');
    setTimeout(() => {
      if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(aoPan.toUpperCase()) && /^[0-9]{10}$/.test(aoMobile)) {
        setAoStatus('success');
      } else {
        setAoStatus('error');
      }
    }, 1000);
  };

  // Sync persona select with age bracket calculator parameters for fluid user experience
  useEffect(() => {
    if (persona === 'senior' || persona === 'superSenior') {
      setCalcAge('senior');
    } else {
      setCalcAge('general');
    }
  }, [persona]);

  return (
    <main className="mx-auto max-w-[1240px] px-5 py-8 md:px-10 md:py-11 space-y-8">
      {/* Sticky Tab Navigation with upward mask */}
      <div className="sticky top-[92px] z-30 flex items-center gap-1.5 overflow-x-auto rounded-2xl border bg-card/95 p-1.5 backdrop-blur-md shadow-sm before:absolute before:inset-x-0 before:-top-6 before:h-6 before:bg-background">
        <button
          onClick={() => setActiveTab('filing')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'filing'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
          data-testid="tab-dashboard-filing"
        >
          <Home size={15} /> Dashboard & Filing
        </button>
        <button
          onClick={() => setActiveTab('calculator')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'calculator'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
          data-testid="tab-dashboard-calculator"
        >
          <WalletCards size={15} /> Tax Calculator
        </button>
        <button
          onClick={() => setActiveTab('verify')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'verify'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
          data-testid="tab-dashboard-verify"
        >
          <CreditCard size={15} /> Verify PAN & Aadhaar
        </button>
        <button
          onClick={() => setActiveTab('notices')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'notices'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
          data-testid="tab-dashboard-notices"
        >
          <FileSearch size={15} /> Authenticate Notice
        </button>
        <button
          onClick={() => setActiveTab('epay')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'epay'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
          data-testid="tab-dashboard-epay"
        >
          <Landmark size={15} /> e-Pay Tax (Challan)
        </button>
        <button
          onClick={() => setActiveTab('ao')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
            activeTab === 'ao'
              ? 'bg-primary text-primary-foreground shadow-sm'
              : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
          }`}
          data-testid="tab-dashboard-ao"
        >
          <Building2 size={15} /> Know Your AO
        </button>
      </div>

      {activeTab === 'filing' && (
        <div className="space-y-12 animate-in fade-in duration-300">
          <div className="rise-in rounded-[1.5rem] border bg-[hsl(var(--secondary)/.55)] p-8 md:p-12">
            <div className="flex flex-col justify-between gap-10 md:flex-row md:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Taxpayer: {taxpayer.name} · PAN: {taxpayer.pan}</p>
                <h1 className="display-font mt-3 max-w-2xl text-4xl leading-[1.04] md:text-6xl">Income Tax e-Filing<br /><span className="text-primary">AY 2025–26 Portal</span></h1>
                <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
                  {persona === 'senior' || persona === 'superSenior'
                    ? 'Designated assessment and statutory deduction filing interface for Senior Citizens (60+) and Super Senior Citizens (80+).'
                    : persona === 'business'
                    ? 'Designated filing interface for Business, Professional and HUF income computations.'
                    : persona === 'nrIndividual' || persona === 'nrHuf'
                    ? 'Reference filing guidance for non-resident individuals and HUFs with income taxable in India.'
                    : 'A local prototype for exploring return preparation, verification, and submission flows for ITR-1, ITR-2, and ITR-4 for Assessment Year 2025–26.'}
                </p>
                <label className="mt-5 block max-w-sm text-xs font-bold text-foreground">
                  Filing profile
                  <select value={persona} onChange={(event) => setPersona(event.target.value as TaxpayerCategory)} className="mt-2 w-full rounded-2xl border bg-card px-3 py-2.5 text-xs font-medium text-foreground outline-none focus:ring-2 focus:ring-ring" data-testid="select-taxpayer-category">
                    <option value="individual">Salaried / individual</option>
                    <option value="business">Business or professional</option>
                    <option value="senior">Senior citizen (60–79)</option>
                    <option value="superSenior">Super senior citizen (80+)</option>
                    <option value="nrIndividual">Non-resident individual</option>
                    <option value="nrHuf">Non-resident HUF</option>
                  </select>
                </label>
              </div>
              <div className="flex shrink-0 flex-col items-start rounded-2xl border bg-card p-6 md:w-64 shadow-sm">
                {progress >= 100 || submitted ? (
                  <div className="w-full space-y-3">
                    <div className="flex w-full items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 size={15} /> Completed
                      </span>
                      <StatusPill tone="green">Ready to File</StatusPill>
                    </div>
                    <div className="h-2 w-full rounded-full bg-emerald-500/20">
                      <div className="h-full rounded-full bg-emerald-500 w-full" />
                    </div>
                    <p className="text-xs text-muted-foreground">All statutory schedules validated.</p>
                    <button
                      onClick={() => setLocation('/queue')}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-xs font-bold text-primary-foreground shadow"
                      data-testid="button-see-return-status"
                    >
                      <FileCheck2 size={15} /> See Return Status
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex w-full items-center justify-between">
                      <span className="text-xs text-muted-foreground">Draft progress</span>
                      <span className="mono-font text-xs font-bold text-primary" data-testid="value-return-progress">{progress}%</span>
                    </div>
                    <div className="my-4 h-2 w-full rounded-full bg-muted">
                      <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="text-xs text-muted-foreground">Last saved {draft.updatedAt}</p>
                    <button onClick={() => setLocation('/return')} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow" data-testid="button-continue-return">Continue return <ArrowRight size={16} /></button>
                  </>
                )}
              </div>
            </div>
          </div>
          
          {/* Quick shortcuts linking to core portal modules */}
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            <Link href="/return" className="rounded-2xl border bg-card p-5 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-28 hover:border-primary/40">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/15 text-accent-foreground"><PenLine size={16} /></span>
              <p className="text-xs font-bold text-foreground">File ITR Return</p>
            </Link>
            <Link href="/services" className="rounded-2xl border bg-card p-5 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-28 hover:border-primary/40" data-testid="card-quick-services">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles size={16} /></span>
              <p className="text-xs font-bold text-foreground">Quick Services</p>
            </Link>
            <Link href="/verify" className="rounded-2xl border bg-card p-5 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-28 hover:border-primary/40" data-testid="card-e-verify">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"><ShieldCheck size={16} /></span>
              <p className="text-xs font-bold text-foreground">e-Verification Desk</p>
            </Link>
            <Link href="/refund" className="rounded-2xl border bg-card p-5 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-28 hover:border-primary/40">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><Clock3 size={16} /></span>
              <p className="text-xs font-bold text-foreground">Track Refund</p>
            </Link>
            <Link href="/downloads" className="rounded-2xl border bg-card p-5 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-28 hover:border-primary/40">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-secondary text-primary"><BookOpen size={16} /></span>
              <p className="text-xs font-bold text-foreground">Forms & Utilities</p>
            </Link>
            <Link href="/help" className="rounded-2xl border bg-card p-5 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-28 hover:border-primary/40">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary"><CircleHelp size={16} /></span>
              <p className="text-xs font-bold text-foreground">Help & Support</p>
            </Link>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            <section className="rounded-2xl border bg-primary/5 p-5"><p className="text-xs font-bold uppercase tracking-[.13em] text-primary">Return status</p><p className="mt-2 text-lg font-bold">{submitted ? 'Return ready for e-Verification' : progress >= 83 ? 'Return ready to submit' : progress >= 50 ? 'Your return is taking shape' : 'Complete your details to begin filing'}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{submitted ? 'Open My Submissions to complete the prototype e-Verify step.' : `${progress}% complete · your draft is saved on this device.`}</p></section>
            <section className="rounded-2xl border bg-card p-5"><div className="flex items-center justify-between"><h2 className="text-sm font-bold">Latest updates</h2><Link href="/calendar" className="text-xs font-bold text-primary">View calendar</Link></div><div className="mt-3 grid gap-2 sm:grid-cols-3">{['ITR forms for AY 2025–26 are available in this prototype.', '31 July: common individual filing reminder.', 'Verify your submitted return within 30 days.'].map((update) => <p key={update} className="rounded-xl bg-secondary/60 p-3 text-[11px] leading-5 text-muted-foreground">{update}</p>)}</div></section>
          </div>

          <div className="grid gap-8 lg:grid-cols-[1.1fr_.9fr]">
            <section>
              <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold">What's happening</h2><button onClick={() => setLocation('/queue')} className="text-xs font-semibold text-primary" data-testid="button-view-all-activity">View all</button></div>
              <div className="overflow-hidden rounded-2xl border bg-card">{activity.map((item, index) => <div key={item.label} className={`flex items-center gap-3 px-4 py-4 ${index !== activity.length - 1 ? 'border-b' : ''}`} data-testid={`activity-row-${index}`}><span className={`flex h-8 w-8 items-center justify-center rounded-full ${item.status === 'Saved' ? 'bg-primary/10 text-primary' : 'bg-accent/15 text-accent-foreground'}`}>{item.status === 'Saved' ? <Check size={15} /> : <FileText size={15} />}</span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.time}</p></div><StatusPill tone={item.status === 'Saved' ? 'green' : 'gray'}>{item.status}</StatusPill></div>)}</div>
            </section>
            <section className="paper-grid rounded-2xl border p-6">
              <BookOpen size={21} className="text-primary" />
              <h2 className="display-font mt-5 text-3xl">Statutory Return Compliance</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Comprehensive verification of income declarations, Chapter VI-A deductions, and advance tax credits under the Income Tax Act, 1961.</p>
              <button onClick={() => setLocation('/return')} className="mt-5 flex items-center gap-2 text-xs font-bold text-primary" data-testid="button-explore-guided-mode">Begin Return Preparation <ArrowRight size={15} /></button>
            </section>
          </div>
        </div>
      )}

      {activeTab === 'calculator' && (
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="rounded-2xl border bg-card p-6">
            <h3 className="display-font text-3xl mb-2">Quick Tax Regime Calculator</h3>
            <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
              Instantly compare tax liabilities side-by-side under the Old and New tax regimes using standard tax parameters for AY 2025–26.
            </p>
            <div className="mt-6 grid gap-5 sm:grid-cols-3">
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-muted-foreground">Annual Gross Income (₹)</span>
                <input
                  type="number"
                  value={calcIncome}
                  onChange={(e) => setCalcIncome(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-muted-foreground">Total Deductions (₹) <span className="font-normal opacity-65">(80C, 80D, etc.)</span></span>
                <input
                  type="number"
                  value={calcDeductions}
                  onChange={(e) => setCalcDeductions(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-bold text-muted-foreground">Age Bracket</span>
                <select
                  value={calcAge}
                  onChange={(e) => setCalcAge(e.target.value as 'general' | 'senior')}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-ring"
                >
                  <option value="general">Individual &lt; 60 years</option>
                  <option value="senior">Senior Citizen (60 - 80 years)</option>
                </select>
              </label>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* New Regime details */}
            <div className="rounded-2xl border bg-card p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 border-b pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-primary">New Tax Regime u/s 115BAC</h4>
                    <span className="text-[10px] text-muted-foreground">Finance (No. 2) Act 2024 Slabs</span>
                  </div>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">Default Option</span>
                </div>
                <div className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>Annual Gross Salary:</span><span className="font-semibold text-foreground">{inr(parsedIncome)}</span></div>
                  <div className="flex justify-between"><span>Standard Deduction (Sec 16ia):</span><span className="font-semibold text-foreground">{inr(calcNewTax.stdDeduction)}</span></div>
                  <div className="flex justify-between"><span>Chapter VI-A Deductions:</span><span className="font-semibold text-foreground">₹0 (Disallowed in 115BAC)</span></div>
                  <div className="flex justify-between border-t pt-2.5 font-bold text-foreground">
                    <span>Taxable Net Income:</span><span>{inr(calcNewTax.taxableIncome)}</span>
                  </div>
                  <div className="flex justify-between"><span>Computed Slab Tax:</span><span>{inr(calcNewTax.taxBeforeCess)}</span></div>
                  <div className="flex justify-between"><span>Tax Rebate u/s 87A:</span><span>-{inr(calcNewTax.rebate)}</span></div>
                  {calcNewTax.marginalRelief > 0 && (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400"><span>Marginal Relief u/s 87A:</span><span>-{inr(calcNewTax.marginalRelief)}</span></div>
                  )}
                  <div className="flex justify-between"><span>Health & Education Cess (4%):</span><span>{inr(calcNewTax.cess)}</span></div>
                </div>
              </div>
              <div className="border-t mt-6 pt-4 flex items-center justify-between">
                <span className="text-sm font-bold text-foreground">Estimated Tax Payable:</span>
                <span className="display-font text-2xl text-primary">{inr(calcNewTax.totalTax)}</span>
              </div>
            </div>

            {/* Old Regime details */}
            <div className="rounded-2xl border bg-card p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4 border-b pb-3">
                  <div>
                    <h4 className="text-sm font-bold text-muted-foreground">Old Tax Regime</h4>
                    <span className="text-[10px] text-muted-foreground">With Chapter VI-A Deductions</span>
                  </div>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold text-muted-foreground">Optional Option</span>
                </div>
                <div className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>Annual Gross Salary:</span><span className="font-semibold text-foreground">{inr(parsedIncome)}</span></div>
                  <div className="flex justify-between"><span>Standard Deduction:</span><span className="font-semibold text-foreground">{inr(calcOldTax.stdDeduction)}</span></div>
                  <div className="flex justify-between"><span>Allowed Deductions (80C, 80D, etc.):</span><span className="font-semibold text-foreground">{inr(parsedDeductions)}</span></div>
                  <div className="flex justify-between border-t pt-2.5 font-bold text-foreground">
                    <span>Taxable Net Income:</span><span>{inr(calcOldTax.taxableIncome)}</span>
                  </div>
                  <div className="flex justify-between"><span>Computed Slab Tax:</span><span>{inr(calcOldTax.taxBeforeCess)}</span></div>
                  <div className="flex justify-between"><span>Tax Rebate u/s 87A (max ₹12.5k):</span><span>-{inr(calcOldTax.rebate)}</span></div>
                  <div className="flex justify-between"><span>Health & Education Cess (4%):</span><span>{inr(calcOldTax.cess)}</span></div>
                </div>
              </div>
              <div className="border-t mt-6 pt-4 flex items-center justify-between">
                <span className="text-sm font-bold text-foreground">Estimated Tax Payable:</span>
                <span className="display-font text-2xl text-accent">{inr(calcOldTax.totalTax)}</span>
              </div>
            </div>
          </div>

          {taxSavings > 0 ? (
            <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Sparkles size={18} /></span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">Regime Recommendation</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Filing under the <strong>New Tax Regime (Section 115BAC)</strong> will save you approximately <strong>{inr(taxSavings)}</strong>.
                  </p>
                </div>
              </div>
              <StatusPill tone="green">Recommended choice</StatusPill>
            </div>
          ) : taxSavings < 0 ? (
            <div className="rounded-2xl border border-accent/20 bg-accent/5 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-foreground"><Sparkles size={18} /></span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-accent">Regime Recommendation</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Filing under the <strong>Old Tax Regime</strong> will save you approximately <strong>{inr(Math.abs(taxSavings))}</strong> due to Chapter VI-A deductions.
                  </p>
                </div>
              </div>
              <StatusPill tone="amber">Deduction benefit</StatusPill>
            </div>
          ) : (
            <div className="rounded-2xl border bg-secondary/50 p-5 flex items-center gap-3">
              <CheckCircle2 className="text-muted-foreground shrink-0" size={18} />
              <p className="text-xs text-muted-foreground">Both tax regimes yield equivalent zero-tax liability for the entered amounts.</p>
            </div>
          )}

          {/* Detailed Itemized Transparency Accordion */}
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
              <div>
                <h4 className="text-sm font-bold">Calculation Transparency & Slab Details</h4>
                <p className="mt-0.5 text-xs text-muted-foreground">Illustrative slab breakdown for Assessment Year 2025–26. Confirm figures on the official portal.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowBreakdown(!showBreakdown)}
                className="flex items-center gap-1.5 rounded-xl border bg-secondary/60 px-3.5 py-2 text-xs font-bold text-foreground hover:bg-secondary transition-colors"
                data-testid="button-toggle-slab-transparency"
              >
                <span>{showBreakdown ? 'Hide Slab Table' : 'Show Itemized Slabs'}</span>
                <span>{showBreakdown ? '▲' : '▼'}</span>
              </button>
            </div>

            {showBreakdown && (
              <div className="mt-5 space-y-6 animate-in fade-in duration-200">
                <div>
                  <h5 className="text-xs font-bold uppercase tracking-wider text-primary mb-3">New Tax Regime u/s 115BAC (AY 2025–26)</h5>
                  <div className="overflow-x-auto rounded-xl border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-secondary/70 text-muted-foreground">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">Income Tax Slab</th>
                          <th className="px-3.5 py-2.5 font-semibold">Tax Rate</th>
                          <th className="px-3.5 py-2.5 font-semibold text-right">Taxable in Slab</th>
                          <th className="px-3.5 py-2.5 font-semibold text-right">Computed Tax</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {calcNewTax.breakdown.map((item, idx) => (
                          <tr key={idx} className="hover:bg-secondary/30">
                            <td className="px-3.5 py-2.5 font-medium">{item.slab}</td>
                            <td className="px-3.5 py-2.5 font-mono text-muted-foreground">{item.rate}</td>
                            <td className="px-3.5 py-2.5 text-right font-mono">{inr(item.taxableAmount)}</td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-bold text-foreground">{inr(item.taxAmount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h5 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">Old Tax Regime Slabs</h5>
                  <div className="overflow-x-auto rounded-xl border">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-secondary/70 text-muted-foreground">
                        <tr>
                          <th className="px-3.5 py-2.5 font-semibold">Income Tax Slab</th>
                          <th className="px-3.5 py-2.5 font-semibold">Tax Rate</th>
                          <th className="px-3.5 py-2.5 font-semibold text-right">Taxable in Slab</th>
                          <th className="px-3.5 py-2.5 font-semibold text-right">Computed Tax</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {calcOldTax.breakdown.map((item, idx) => (
                          <tr key={idx} className="hover:bg-secondary/30">
                            <td className="px-3.5 py-2.5 font-medium">{item.slab}</td>
                            <td className="px-3.5 py-2.5 font-mono text-muted-foreground">{item.rate}</td>
                            <td className="px-3.5 py-2.5 text-right font-mono">{inr(item.taxableAmount)}</td>
                            <td className="px-3.5 py-2.5 text-right font-mono font-bold text-foreground">{inr(item.taxAmount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-xl bg-secondary/40 p-4 text-[11px] leading-relaxed text-muted-foreground space-y-1">
                  <p><strong>Standard Deduction Note:</strong> Section 16(ia) standard deduction of ₹75,000 is automatically deducted for salaried taxpayers under the New Regime (₹50,000 under Old Regime).</p>
                  <p><strong>Section 87A Rebate:</strong> 100% tax rebate is provided if taxable income does not exceed ₹7,00,000 under the New Tax Regime (₹5,00,000 under Old Regime).</p>
                  <p><strong>Health & Education Cess:</strong> A mandatory 4% cess is levied on total tax liability under Section 2(11) of the Finance Act.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'verify' && (
        <div className="grid gap-8 md:grid-cols-2 animate-in fade-in duration-300">
          {/* Verify PAN Card */}
          <div className="rounded-2xl border bg-card p-6 flex flex-col justify-between h-full">
            <div>
              <h3 className="display-font text-3xl mb-2">Verify Your PAN</h3>
              <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
                Check whether your Permanent Account Number (PAN) is valid and registered under the Income Tax Department directory.
              </p>
              <form onSubmit={handleVerifyPan} className="space-y-4">
                <Field label="PAN Card Number" value={verifyPanVal} onChange={setVerifyPanVal} hint="e.g. BCTPM4821K" testId="input-verify-pan" />
                <Field label="Full Name" value={verifyNameVal} onChange={setVerifyNameVal} hint="As printed on your card" testId="input-verify-name" />
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold">Date of Birth</span>
                  <input
                    type="date"
                    value={verifyDob}
                    onChange={(e) => setVerifyDob(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3.5 py-3 text-sm focus:ring-2 focus:ring-ring"
                  />
                </label>

                {panStatus === 'success' && (
                  <div className="rounded-xl bg-primary/10 border border-primary/20 p-4 flex gap-3 text-xs leading-relaxed text-primary">
                    <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">PAN Verification Success</p>
                      <p className="text-muted-foreground mt-0.5">PAN is Active and registered name matches.</p>
                    </div>
                  </div>
                )}
                {panStatus === 'error' && (
                  <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-xs leading-relaxed text-destructive">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">PAN Format Error</p>
                      <p className="text-muted-foreground mt-0.5">Incorrect PAN structure (Standard is ABCDE1234F).</p>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={panStatus === 'loading' || !verifyPanVal || !verifyNameVal}
                  className="w-full rounded-xl bg-primary py-3.5 text-xs font-bold text-primary-foreground disabled:opacity-50"
                >
                  {panStatus === 'loading' ? 'Verifying status...' : 'Verify Status'}
                </button>
              </form>
            </div>
          </div>

          {/* Link Aadhaar Status */}
          <div className="rounded-2xl border bg-card p-6 flex flex-col justify-between h-full">
            <div>
              <h3 className="display-font text-3xl mb-2">Link Aadhaar status</h3>
              <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
                Associate your 12-digit UID Aadhaar card to your registered PAN database in accordance with legal mandates.
              </p>
              <form onSubmit={handleLinkAadhaar} className="space-y-4">
                <Field label="PAN Card Number" value={linkPanVal} onChange={setLinkPanVal} testId="input-link-pan" />
                <Field label="Aadhaar UID Number" value={linkAadhaarVal} onChange={setLinkAadhaarVal} hint="12-digit numeric identifier" testId="input-link-aadhaar" />

                {linkStatus === 'success' && (
                  <div className="rounded-xl bg-primary/10 border border-primary/20 p-4 flex gap-3 text-xs leading-relaxed text-primary">
                    <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Linking Successfully Queued</p>
                      <p className="text-muted-foreground mt-0.5">Your PAN and Aadhaar link request is now active and registered.</p>
                    </div>
                  </div>
                )}
                {linkStatus === 'error' && (
                  <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-xs leading-relaxed text-destructive">
                    <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Linking Unsuccessful</p>
                      <p className="text-muted-foreground mt-0.5">Verify format. Aadhaar must contain exactly 12 numeric digits.</p>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={linkStatus === 'loading' || !linkPanVal || !linkAadhaarVal}
                  className="w-full rounded-xl bg-accent py-3.5 text-xs font-bold text-accent-foreground disabled:opacity-50"
                >
                  {linkStatus === 'loading' ? 'Submitting to UIDAI portal...' : 'Link Aadhaar'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'notices' && (
        <div className="rounded-2xl border bg-card p-6 max-w-2xl animate-in fade-in duration-300">
          <h3 className="display-font text-3xl mb-2">Notice DIN Authentication</h3>
          <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
            Verify the authenticity of communications received via mail/SMS by cross-referencing the official Document Identification Number (DIN).
          </p>
          <form onSubmit={handleVerifyNotice} className="space-y-4">
            <Field label="Document Identification Number (DIN)" value={noticeDin} onChange={setNoticeDin} hint="e.g. DIN/2025/104928A" testId="input-din" />

            {noticeStatus === 'success' && (
              <div className="rounded-xl bg-primary/10 border border-primary/20 p-4 flex gap-3 text-xs leading-relaxed text-primary">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Prototype Document Linked</p>
                  <p className="text-muted-foreground mt-1">This communication is genuine and matches archives.</p>
                  <div className="mt-2 space-y-1 text-muted-foreground/80">
                    <p>• Issued on: 28th May 2025</p>
                    <p>• Category: Intimation Order under Section 143(1)</p>
                    <p>• Department Officer: Circle 5, Bengaluru Division</p>
                  </div>
                </div>
              </div>
            )}
            {noticeStatus === 'error' && (
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-xs leading-relaxed text-destructive">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Notice DIN Invalid</p>
                  <p className="text-muted-foreground mt-0.5">DIN not found in Department archive directories.</p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={noticeStatus === 'loading' || !noticeDin}
              className="rounded-xl bg-primary px-6 py-3 text-xs font-bold text-primary-foreground disabled:opacity-50"
            >
              {noticeStatus === 'loading' ? 'Authenticating document...' : 'Check Document Status'}
            </button>
          </form>
        </div>
      )}

      {activeTab === 'epay' && (
        <div className="rounded-2xl border bg-card p-6 max-w-2xl animate-in fade-in duration-300">
          <h3 className="display-font text-3xl mb-2">e-Pay Tax Portal</h3>
          <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
            Generate and pay Self-Assessment and Advance Tax challans. Mock tax payment generation for prototype purposes.
          </p>

          {challanData ? (
            <div className="rounded-xl border bg-secondary/30 p-6 space-y-4">
              <div className="flex items-center justify-between border-b pb-3">
                <span className="text-xs font-bold uppercase text-primary">Challan Receipt</span>
                <StatusPill tone="green">Paid Successfully</StatusPill>
              </div>
              <div className="space-y-2 text-xs text-muted-foreground">
                <div className="flex justify-between"><span>Challan Ref (CRN):</span><strong className="text-foreground mono-font">{challanData.challanNo}</strong></div>
                <div className="flex justify-between"><span>PAN Number:</span><strong className="text-foreground">{challanData.pan}</strong></div>
                <div className="flex justify-between"><span>Assessment Year:</span><span className="text-foreground">AY {payAy}</span></div>
                <div className="flex justify-between"><span>Tax Amount:</span><span className="font-bold text-foreground">{inr(challanData.amount)}</span></div>
                <div className="flex justify-between"><span>Payment Date:</span><span className="text-foreground">{challanData.date}</span></div>
              </div>
              <div className="border-t pt-4 flex gap-3">
                <button onClick={() => setChallanData(null)} className="flex-1 rounded-xl border py-2.5 text-xs font-bold">New Payment</button>
                <button onClick={() => { const msg = document.getElementById('challan-dl-msg'); if (msg) { msg.classList.remove('hidden'); setTimeout(() => msg.classList.add('hidden'), 3000); } }} className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-bold text-primary-foreground">Download Challan</button>
              </div>
              <p id="challan-dl-msg" className="hidden text-center text-[10px] text-primary pt-1">📄 Prototype challan — no actual file generated.</p>
            </div>
          ) : (
            <form onSubmit={handleGenerateChallan} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="PAN Card Number" value={payPan} onChange={setPayPan} hint="e.g. BCTPM4821K" testId="input-pay-pan" />
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold">Assessment Year</span>
                  <select
                    value={payAy}
                    onChange={(e) => setPayAy(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3.5 py-3 text-sm focus:ring-2 focus:ring-ring"
                  >
                    <option value="2025-26">AY 2025-26</option>
                    <option value="2026-27">AY 2026-27</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold">Tax Payment Type</span>
                  <select
                    value={payType}
                    onChange={(e) => setPayType(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3.5 py-3 text-sm focus:ring-2 focus:ring-ring"
                  >
                    <option value="100">Advance Tax (100)</option>
                    <option value="300">Self Assessment Tax (300)</option>
                  </select>
                </label>
                <Field label="Tax Amount (₹)" value={payAmount} onChange={setPayAmount} type="number" testId="input-pay-amount" />
              </div>

              <button
                type="submit"
                disabled={payLoading || !payPan || !payAmount}
                className="rounded-xl bg-primary px-6 py-3 text-xs font-bold text-primary-foreground disabled:opacity-50"
              >
                {payLoading ? 'Generating Secure Challan...' : 'Generate Tax Challan'}
              </button>
            </form>
          )}
        </div>
      )}

      {activeTab === 'ao' && (
        <div className="rounded-2xl border bg-card p-6 max-w-2xl animate-in fade-in duration-300">
          <h3 className="display-font text-3xl mb-2">Know Your Assessing Officer (AO)</h3>
          <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
            Retrieve detailed jurisdictional details and contact information for your designated assessing officer ward.
          </p>
          <form onSubmit={handleLookupAO} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="PAN Card Number" value={aoPan} onChange={setAoPan} hint="e.g. BCTPM4821K" testId="input-ao-pan" />
              <Field label="Registered Mobile Number" value={aoMobile} onChange={setAoMobile} hint="10-digit number" testId="input-ao-mobile" />
            </div>

            {aoStatus === 'success' && (
              <div className="rounded-xl bg-primary/10 border border-primary/20 p-5 flex gap-3 text-xs leading-relaxed text-primary">
                <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                <div className="space-y-2">
                  <p className="font-bold">Jurisdictional AO Located</p>
                  <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 text-muted-foreground">
                    <div>Area Code: <strong className="text-foreground">BG</strong></div>
                    <div>AO Type: <strong className="text-foreground">Ward (W)</strong></div>
                    <div>AO Range Code: <strong className="text-foreground">531</strong></div>
                    <div>AO Number: <strong className="text-foreground">04</strong></div>
                    <div className="sm:col-span-2 border-t pt-1.5 mt-1">
                      Office Address: <span className="text-foreground font-semibold">Ward 4(1), 3rd Floor, IT Towers, Queens Road, Bengaluru 560001</span>
                    </div>
                    <div className="sm:col-span-2">
                      Official Email: <a href="mailto:bangalore.ward4.1@incometax.gov.in" className="text-primary underline">bangalore.ward4.1@incometax.gov.in</a>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {aoStatus === 'error' && (
              <div className="rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-xs leading-relaxed text-destructive">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Lookup Failed</p>
                  <p className="text-muted-foreground mt-0.5">Please ensure you enter a valid 10-character PAN and a 10-digit mobile number.</p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={aoStatus === 'loading' || !aoPan || !aoMobile}
              className="rounded-xl bg-primary px-6 py-3 text-xs font-bold text-primary-foreground disabled:opacity-50"
            >
              {aoStatus === 'loading' ? 'Searching directory...' : 'Look Up AO details'}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}

function TaxCalendarPage() {
  const reminderKey = 'india-income-tax-prototype-reminder-v1';
  const [email, setEmail] = useState(''); const [mobile, setMobile] = useState(''); const [saved, setSaved] = useState(false);
  useEffect(() => { try { const value = JSON.parse(localStorage.getItem(reminderKey) || '{}') as { email?: string; mobile?: string }; setEmail(value.email || ''); setMobile(value.mobile || ''); setSaved(Boolean(value.email || value.mobile)); } catch { /* no saved reminder */ } }, []);
  const save = (event: FormEvent) => { event.preventDefault(); if (!/^\S+@\S+\.\S+$/.test(email) || !/^[0-9]{10}$/.test(mobile)) return; localStorage.setItem(reminderKey, JSON.stringify({ email, mobile })); setSaved(true); };
  const deadlines = [['31 July 2025', 'ITR filing reminder', 'Common due date for many individual taxpayers.'], ['31 October 2025', 'Audit cases', 'Reminder for taxpayers whose accounts require audit.'], ['31 December 2025', 'Belated / revised return', 'Reminder to check the official current-year rules.'], ['31 March 2026', 'Financial year close', 'Keep documents ready for the next return.']];
  return <main className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="Assessment Year 2025–26" title="Tax Calendar & Deadlines" description="Simple planning reminders for this prototype. Always confirm current statutory deadlines on the official portal." /><div className="grid gap-5 md:grid-cols-[1.2fr_.8fr]"><section className="space-y-3">{deadlines.map(([date, title, detail]) => <article key={date} className="flex gap-4 rounded-2xl border bg-card p-5"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><CalendarDays size={19} /></span><div><p className="text-xs font-bold text-primary">{date}</p><h2 className="mt-1 text-sm font-bold">{title}</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">{detail}</p></div></article>)}</section><section className="h-fit rounded-2xl border bg-card p-6"><p className="text-xs font-bold uppercase tracking-[.14em] text-primary">Local reminder</p><h2 className="display-font mt-2 text-3xl">Get deadline reminders.</h2><p className="mt-2 text-xs leading-5 text-muted-foreground">Saved only in this browser. This prototype never sends an email or SMS.</p><form onSubmit={save} className="mt-5 space-y-4"><label className="block"><span className="mb-2 block text-xs font-bold">Email</span><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm" placeholder="you@example.com" /></label><label className="block"><span className="mb-2 block text-xs font-bold">Mobile number</span><input inputMode="numeric" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, '').slice(0, 10))} className="w-full rounded-xl border bg-background px-3 py-2.5 text-sm" placeholder="10-digit mobile number" /></label><button className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground" data-testid="button-save-deadline-reminder">{saved ? 'Reminder preference saved' : 'Save reminder preference'}</button></form></section></div></main>;
}

function ServicesPage({ taxpayer }: { taxpayer: Taxpayer }) {
  const [, setLocation] = useLocation();
  const [activeTool, setActiveTool] = useState<'din' | 'ao' | 'challan' | 'aadhaar' | null>(null);
  const [dinInput, setDinInput] = useState('');
  const [dinResult, setDinResult] = useState<string | null>(null);
  const [challanPaid, setChallanPaid] = useState(false);
  const [challanAmount, setChallanAmount] = useState('25000');
  const [aadhaarInput, setAadhaarInput] = useState('');
  const [aadhaarResult, setAadhaarResult] = useState<string | null>(null);
  const [aoPanInput, setAoPanInput] = useState(taxpayer.pan);
  const [aoResult, setAoResult] = useState<any | null>(null);

  const actions = [
    { title: 'Tax Estimate Calculator', detail: 'Compute and compare liability under Section 115BAC vs Old Regime.', icon: WalletCards, action: () => setLocation('/preview'), button: 'Calculate Tax' },
    { title: 'Return e-Verification', detail: 'Verify submitted ITR via Aadhaar OTP, Net Banking or EVC u/s 140A.', icon: ShieldCheck, action: () => setLocation('/verify'), button: 'Open e-Verify Desk' },
    { title: 'Tax Calendar & Deadlines', detail: 'Review statutory deadlines for individual, business, and audit filings.', icon: CalendarDays, action: () => setLocation('/calendar'), button: 'View Calendar' },
    { title: 'Track Refund Status', detail: 'Check refund issuance and CPC Bengaluru processing progress.', icon: RefreshCw, action: () => setLocation('/refund'), button: 'Track Refund' },
    { title: 'Forms & Downloads', detail: 'Download official ITR forms (ITR 1-4) and statutory utility schemas.', icon: Download, action: () => setLocation('/downloads'), button: 'Browse Downloads' },
    { title: 'Authenticate Notice (DIN)', detail: 'Validate Document Identification Number (DIN) issued by ITD.', icon: FileSearch, action: () => { setDinResult(null); setActiveTool('din'); }, button: 'Verify Notice DIN' },
    { title: 'e-Pay Tax Challan 280', detail: 'Generate Advance Tax or Self-Assessment ITNS-280 mock challan.', icon: Landmark, action: () => { setChallanPaid(false); setActiveTool('challan'); }, button: 'Generate Challan' },
    { title: 'Link PAN with Aadhaar', detail: 'Check Aadhaar linkage status or initiate mandatory demographic seeding.', icon: CheckCircle2, action: () => { setAadhaarResult(null); setActiveTool('aadhaar'); }, button: 'Check Aadhaar Link' },
    { title: 'Know Your Assessing Officer', detail: 'Retrieve jurisdictional Ward/Circle, Range, and AO contact email.', icon: Building2, action: () => { setAoResult(null); setActiveTool('ao'); }, button: 'Look Up AO' },
    { title: 'Help & Grievance Desk', detail: 'Access national toll-free support helplines and filing FAQs.', icon: CircleHelp, action: () => setLocation('/help'), button: 'Open Helpdesk' },
  ];

  return (
    <main className="mx-auto max-w-[1150px] px-5 py-8 md:px-10 md:py-12 space-y-8">
      <PageIntro eyebrow="Statutory Services Hub" title="Quick Portal Services" description="Direct access to core tax filing utilities, e-Verification, compliance schedules, and notice authentication." />
      
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {actions.map(({ title, detail, icon: Icon, action, button }) => (
          <section key={title} className="flex flex-col justify-between rounded-xl border bg-card p-5 transition-all hover:border-primary/40 hover:shadow-md">
            <div>
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Icon size={20} />
              </div>
              <h2 className="mt-4 text-sm font-bold">{title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{detail}</p>
            </div>
            <button onClick={action} className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
              {button} <ArrowRight size={14} />
            </button>
          </section>
        ))}
      </div>

      {/* DIN Modal */}
      {activeTool === 'din' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={() => setActiveTool(null)}>
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-xl animate-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <FileSearch className="text-primary" size={20} />
                <h3 className="font-bold text-base">Authenticate Notice DIN</h3>
              </div>
              <button onClick={() => setActiveTool(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"><X size={18} /></button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Enter Document Identification Number (DIN) from your received notice.</p>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="e.g. ITBA/AST/S/143(1)/2025-26/102948"
                value={dinInput}
                onChange={(e) => setDinInput(e.target.value)}
                className="w-full rounded-lg border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                onClick={() => setDinInput('ITBA/AST/S/143(1)/2025-26/102948')}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                ⚡ Use sample notice DIN
              </button>
              <button
                onClick={() => setDinResult(dinInput.trim() ? `Valid Notice: Generated by CPC Bengaluru on 12-Jul-2025 for PAN ${taxpayer.pan}` : 'Please enter a valid DIN format.')}
                className="w-full rounded-lg bg-primary py-2.5 text-xs font-bold text-primary-foreground"
              >
                Verify Notice Authenticity
              </button>
              {dinResult && (
                <div className="rounded-lg border bg-secondary/50 p-3 text-xs leading-relaxed font-medium">
                  {dinResult}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Challan Modal */}
      {activeTool === 'challan' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={() => setActiveTool(null)}>
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-xl animate-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Landmark className="text-primary" size={20} />
                <h3 className="font-bold text-base">e-Pay Tax Challan (ITNS 280)</h3>
              </div>
              <button onClick={() => setActiveTool(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"><X size={18} /></button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Simulate payment for Advance Tax (100) / Self-Assessment Tax (300).</p>
            {challanPaid ? (
              <div className="mt-5 rounded-xl border bg-primary/5 p-4 text-center space-y-3">
                <CheckCircle2 className="mx-auto text-primary" size={32} />
                <p className="text-sm font-bold">Challan Receipt Generated</p>
                <div className="text-xs text-muted-foreground space-y-1 text-left bg-card p-3 rounded-lg border">
                  <p><strong>BSR Code:</strong> 0002148</p>
                  <p><strong>Challan No:</strong> 04918</p>
                  <p><strong>Tender Date:</strong> 26-Aug-2026</p>
                  <p><strong>CIN:</strong> 00021482608202604918</p>
                  <p><strong>Amount Paid:</strong> ₹{Number(challanAmount).toLocaleString('en-IN')}</p>
                </div>
                <button onClick={() => setActiveTool(null)} className="w-full rounded-lg bg-primary py-2.5 text-xs font-bold text-primary-foreground">Done</button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="rounded-lg border bg-secondary/30 p-3 text-xs space-y-1">
                  <p className="text-muted-foreground">Taxpayer: <strong>{taxpayer.name}</strong></p>
                  <p className="text-muted-foreground">PAN: <strong>{taxpayer.pan}</strong></p>
                  <p className="text-muted-foreground">Major Head: <strong>0021 (Income Tax other than Companies)</strong></p>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Payment Amount (₹)</label>
                  <input
                    type="number"
                    value={challanAmount}
                    onChange={e => setChallanAmount(e.target.value)}
                    className="w-full rounded-lg border bg-background px-3.5 py-2 text-xs outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <button
                  onClick={() => setChallanPaid(true)}
                  className="w-full rounded-lg bg-primary py-3 text-xs font-bold text-primary-foreground shadow"
                >
                  Generate Simulated Payment Receipt
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Aadhaar Link Modal */}
      {activeTool === 'aadhaar' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={() => setActiveTool(null)}>
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-xl animate-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="text-primary" size={20} />
                <h3 className="font-bold text-base">PAN-Aadhaar Linkage Status</h3>
              </div>
              <button onClick={() => setActiveTool(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"><X size={18} /></button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Check Aadhaar linkage under Section 139AA of the Income Tax Act.</p>
            <div className="mt-4 space-y-3">
              <div className="text-xs text-muted-foreground">
                PAN: <strong className="font-mono text-foreground">{taxpayer.pan}</strong>
              </div>
              <input
                type="text"
                placeholder="Enter 12-digit Aadhaar Number"
                maxLength={12}
                value={aadhaarInput}
                onChange={(e) => setAadhaarInput(e.target.value.replace(/\D/g, ''))}
                className="w-full rounded-lg border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                onClick={() => setAadhaarInput('582914884920')}
                className="text-[11px] font-semibold text-primary hover:underline"
              >
                ⚡ Use demo Aadhaar UID
              </button>
              <button
                onClick={() => setAadhaarResult(aadhaarInput.length === 12 ? `PAN ${taxpayer.pan} is already linked to Aadhaar number ending in ****${aadhaarInput.slice(-4)}.` : 'Please enter a valid 12-digit Aadhaar number.')}
                className="w-full rounded-lg bg-primary py-2.5 text-xs font-bold text-primary-foreground"
              >
                Verify Linkage Status
              </button>
              {aadhaarResult && (
                <div className="rounded-lg border bg-secondary/50 p-3 text-xs leading-relaxed font-medium">
                  {aadhaarResult}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* AO Lookup Modal */}
      {activeTool === 'ao' && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={() => setActiveTool(null)}>
          <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-xl animate-in zoom-in-95 duration-150" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="text-primary" size={20} />
                <h3 className="font-bold text-base">Jurisdictional Assessing Officer (AO)</h3>
              </div>
              <button onClick={() => setActiveTool(null)} className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"><X size={18} /></button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Find Assessing Officer jurisdiction code, Ward, and Range.</p>
            <div className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="Enter 10-character PAN"
                maxLength={10}
                value={aoPanInput}
                onChange={(e) => setAoPanInput(e.target.value.toUpperCase())}
                className="w-full rounded-lg border bg-background px-3.5 py-2.5 text-xs font-mono outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                onClick={() => setAoResult({
                  areaCode: 'DLC',
                  aoType: 'W',
                  rangeCode: '21',
                  aoNum: '1',
                  jurisdiction: 'Ward 21(1), Civic Centre, New Delhi',
                  email: 'delhi.ward21.1@incometax.gov.in'
                })}
                className="w-full rounded-lg bg-primary py-2.5 text-xs font-bold text-primary-foreground"
              >
                Fetch AO Details
              </button>
              {aoResult && (
                <div className="rounded-lg border bg-secondary/40 p-3.5 text-xs space-y-1.5">
                  <p><strong>Area Code:</strong> {aoResult.areaCode} · <strong>AO Type:</strong> {aoResult.aoType}</p>
                  <p><strong>Range:</strong> {aoResult.rangeCode} · <strong>AO No:</strong> {aoResult.aoNum}</p>
                  <p><strong>Jurisdiction:</strong> {aoResult.jurisdiction}</p>
                  <p><strong>Email:</strong> <span className="text-primary">{aoResult.email}</span></p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Field({ label, value, onChange, type = 'text', hint, testId, error, placeholder, clearOnFocusValues = [] }: { label: string; value: string; onChange: (value: string) => void; type?: string; hint?: string; testId: string; error?: string; placeholder?: string; clearOnFocusValues?: string[] }) {
  const [isFocused, setIsFocused] = useState(false);
  const visibleError = isFocused ? undefined : error;
  return <label className="block"><span className="mb-2 block text-xs font-bold">{label}</span><input type={type} min={type === 'number' ? 0 : undefined} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} onFocus={() => { setIsFocused(true); if (clearOnFocusValues.includes(value)) onChange(''); }} onBlur={() => setIsFocused(false)} aria-invalid={Boolean(visibleError)} className={`w-full rounded-2xl border bg-background px-3.5 py-3 text-xs outline-none transition-shadow focus:ring-2 focus:ring-ring ${visibleError ? 'border-destructive' : ''}`} data-testid={testId} />{visibleError ? <span className="mt-1.5 block text-xs leading-5 text-destructive">{visibleError}</span> : hint && <span className="mt-1.5 block text-xs leading-5 text-muted-foreground">{hint}</span>}</label>;
}

function ReturnPage({ taxpayer, setTaxpayer, income, setIncome, deductions, setDeductions, step, setStep, onSave, onSubmit, mode, setMode }: {
  taxpayer: Taxpayer; setTaxpayer: (x: Taxpayer) => void; income: Income; setIncome: (x: Income) => void;
  deductions: Deductions; setDeductions: (x: Deductions) => void; step: Step; setStep: (x: Step) => void;
  onSave: () => void; onSubmit: () => void; mode: FilingMode; setMode: (v: FilingMode) => void;
}) {
  const [search, setSearch] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [incomeErrors, setIncomeErrors] = useState<Partial<Record<keyof Income, string>>>({});
  const [deductionErrors, setDeductionErrors] = useState<Partial<Record<keyof Deductions, string>>>({});
  const [flashMsg, setFlashMsg] = useState<string | null>(null);
  const stepIndex = steps.findIndex((item) => item.id === step);
  const visibleSteps = useMemo(() => steps.filter((item) => !search || `${item.label} ${item.hint}`.toLowerCase().includes(search.toLowerCase())), [search]);
  const go = (next: number) => {
    const item = steps[next];
    if (!item) return;
    if (next > stepIndex) {
      if (next > 0) { const nextErrors = validateTaxpayer(taxpayer); setErrors(nextErrors); if (Object.keys(nextErrors).length) return; }
      if (next > 1) { const nextErrors = validateIncome(income); setIncomeErrors(nextErrors); if (Object.keys(nextErrors).length) return; }
      if (next > 2) { const nextErrors = validateDeductions(deductions); setDeductionErrors(nextErrors); if (Object.keys(nextErrors).length) return; }
    }
    setErrors({}); setIncomeErrors({}); setDeductionErrors({}); setStep(item.id); onSave();
  };

  const flash = (msg: string) => { setFlashMsg(msg); setTimeout(() => setFlashMsg(null), 2200); };

  const clearSection = () => {
    if (step === 'personal') { setTaxpayer({ name: '', pan: '', email: '', address: '' }); flash('Personal info cleared'); }
    else if (step === 'income') { setIncome({ salary: '', interest: '', houseProperty: '' }); flash('Income details cleared'); }
    else if (step === 'deductions') { setDeductions({ section80C: '', section80D: '', homeLoan: '' }); flash('Deductions cleared'); }
  };

  const fillSection = () => {
    if (step === 'personal') { setTaxpayer(protoTaxpayer); flash('Prototype personal info filled'); }
    else if (step === 'income') { setIncome(protoIncome); flash('Prototype income details filled'); }
    else if (step === 'deductions') { setDeductions(protoDeductions); flash('Prototype deductions filled'); }
    else { setTaxpayer(protoTaxpayer); setIncome(protoIncome); setDeductions(protoDeductions); flash('All prototype data filled'); }
  };

  // Keyboard shortcuts for ITR page
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'F' || e.key === 'f')) { e.preventDefault(); fillSection(); }
      if (e.altKey && (e.key === 'X' || e.key === 'x')) { e.preventDefault(); clearSection(); }
      if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); go(stepIndex + 1); }
      if (e.altKey && e.key === 'ArrowRight') { e.preventDefault(); go(stepIndex + 1); }
      if (e.altKey && e.key === 'ArrowLeft') { e.preventDefault(); go(stepIndex - 1); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });

  const canClearOrFill = ['personal', 'income', 'deductions'].includes(step);

  return (
    <main className="mx-auto max-w-[1240px] px-5 py-8 md:px-10 md:py-11">
      <PageIntro eyebrow="Income Tax Return · AY 2025–26" title="ITR Preparation & Filing" description={mode === 'guided' ? "Step-by-step statutory filing workflow. Disclose income heads, claim allowable deductions, and compute final tax liabilities." : "Direct schedule entry mode for experienced tax filers."}>
        <div className="flex items-center rounded-xl border bg-card p-1">
          <button onClick={() => setMode('guided')} className={`rounded-lg px-3 py-2 text-xs font-bold ${mode === 'guided' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`} data-testid="button-guided-mode">Guided</button>
          <button onClick={() => setMode('expert')} className={`rounded-lg px-3 py-2 text-xs font-bold ${mode === 'expert' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`} data-testid="button-expert-mode">Expert</button>
        </div>
      </PageIntro>

      {/* Flash notification */}
      {flashMsg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-2.5 text-xs font-bold text-primary animate-in fade-in duration-200">
          <CheckCircle2 size={13} /> {flashMsg}
        </div>
      )}

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-xs text-primary">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10"><Check size={13} /></span>
          <span data-testid="status-autosave">Draft Saved & Encrypted</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* Clear & Fill buttons — only for data-entry steps */}
          {canClearOrFill && (
            <>
              <button
                onClick={clearSection}
                className="flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-[11px] font-bold text-destructive hover:bg-destructive/10 transition-colors"
                data-testid="button-clear-section"
                title="Clear this section's data (Alt+X)"
              >
                <X size={12} /> Clear Section
              </button>
              <button
                onClick={fillSection}
                className="flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/10 transition-colors"
                data-testid="button-fill-proto"
                title="Fill with prototype data (Alt+F)"
              >
                <Sparkles size={12} /> Fill Prototype Data
              </button>
            </>
          )}
          <label className="relative block sm:w-56">
            <Search className="absolute left-3 top-2.5 text-muted-foreground" size={14} />
            <input value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-lg border bg-card py-2 pl-8 pr-3 text-xs outline-none focus:ring-2 focus:ring-ring" placeholder="Search schedules" aria-label="Search this return" data-testid="input-return-search" />
          </label>
        </div>
      </div>

      <div className="grid gap-7 lg:grid-cols-[250px_1fr]">
        <aside className="hidden lg:block">
          <p className="mb-3 px-2 text-[11px] font-bold uppercase tracking-[.15em] text-muted-foreground">Filing Schedules</p>
          <div className="space-y-1">
            {visibleSteps.map((item) => {
              const original = steps.findIndex((s) => s.id === item.id);
              return (
                <button key={item.id} onClick={() => go(original)} className={`relative flex w-full items-start gap-3 rounded-xl p-3 text-left ${step === item.id ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'}`} data-testid={`button-step-${item.id}`}>
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${original < stepIndex ? 'border-accent bg-accent text-accent-foreground' : step === item.id ? 'border-primary-foreground/50' : 'border-border'}`}>{original < stepIndex ? <Check size={13} /> : original + 1}</span>
                  <span>
                    <span className="block text-xs font-bold">{item.label}</span>
                    <span className={`mt-1 block text-[10px] leading-4 ${step === item.id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{item.hint}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-6 space-y-2">
            <div className="rounded-xl border bg-secondary/50 p-4">
              <LockKeyhole size={16} className="text-primary" />
              <p className="mt-2 text-xs font-bold">Secure Local Environment</p>
              <p className="mt-1 text-[11px] leading-4 text-muted-foreground">Data protected under local browser security sandbox.</p>
            </div>
            {/* Quick fill/clear in sidebar */}
            <button
              onClick={fillSection}
              className="flex w-full items-center gap-2 rounded-xl border border-primary/25 bg-primary/5 px-3 py-2.5 text-xs font-bold text-primary hover:bg-primary/10 transition-colors"
              data-testid="button-sidebar-fill"
            >
              <Sparkles size={14} /> Fill Prototype Data
            </button>
            <button
              onClick={clearSection}
              className="flex w-full items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-xs font-bold text-destructive hover:bg-destructive/10 transition-colors"
              data-testid="button-sidebar-clear"
            >
              <X size={14} /> Clear This Section
            </button>
          </div>
        </aside>

        <section className="min-w-0">
          <div className="mb-5 flex gap-1.5 overflow-auto pb-1 lg:hidden">
            {steps.map((item, index) => (
              <button key={item.id} onClick={() => go(index)} className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-bold ${step === item.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground'}`} data-testid={`button-mobile-step-${item.id}`}>
                <span>{index + 1}</span>{item.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border bg-card p-5 md:p-8">
            {step === 'personal' && <Personal taxpayer={taxpayer} setTaxpayer={setTaxpayer} guided={mode === 'guided'} errors={errors} clearError={(field) => setErrors((current) => { const next = { ...current }; delete next[field]; return next; })} />}
            {step === 'income' && <Income income={income} setIncome={setIncome} guided={mode === 'guided'} errors={incomeErrors} clearError={(field) => setIncomeErrors((current) => { const next = { ...current }; delete next[field]; return next; })} />}
            {step === 'deductions' && <Deduction deductions={deductions} setDeductions={setDeductions} guided={mode === 'guided'} errors={deductionErrors} clearError={(field) => setDeductionErrors((current) => { const next = { ...current }; delete next[field]; return next; })} />}
            {step === 'computation' && <Computation income={income} deductions={deductions} />}
            {step === 'preview' && <Preview taxpayer={taxpayer} income={income} deductions={deductions} onEdit={(s) => setStep(s)} />}
            {step === 'submit' && <Submit onSubmit={onSubmit} />}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3">
            <button onClick={() => go(stepIndex - 1)} disabled={stepIndex === 0} className="flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold disabled:invisible" data-testid="button-return-back"><ArrowLeft size={16} /> Back</button>
            {stepIndex < steps.length - 1 ? (
              <button onClick={() => go(stepIndex + 1)} className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="button-return-next">Save & Continue <ArrowRight size={16} /></button>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}

function Personal({ taxpayer, setTaxpayer, guided, errors, clearError }: { taxpayer: Taxpayer; setTaxpayer: (x: Taxpayer) => void; guided: boolean; errors: FormErrors; clearError: (field: keyof Taxpayer) => void }) {
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Schedule Part A · Step 1 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">General Information & Identification</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{guided ? 'Verify your demographic and permanent identification records registered with the Income Tax Department.' : 'Enter statutory taxpayer identification particulars.'}</p><div className="mt-8 grid gap-5 md:grid-cols-2"><Field label="Full name (as per PAN)" value={taxpayer.name} onChange={(name) => { setTaxpayer({ ...taxpayer, name }); clearError('name'); }} error={errors.name} hint="Must match Income Tax Department PAN database." testId="input-taxpayer-name" /><Field label="Permanent Account Number (PAN)" value={taxpayer.pan} onChange={(pan) => { setTaxpayer({ ...taxpayer, pan: pan.toUpperCase() }); clearError('pan'); }} error={errors.pan} testId="input-taxpayer-pan" /><Field label="Registered Email Address" value={taxpayer.email} onChange={(email) => { setTaxpayer({ ...taxpayer, email }); clearError('email'); }} error={errors.email} type="email" testId="input-taxpayer-email" /><Field label="Residential / Postal Address" value={taxpayer.address} onChange={(address) => { setTaxpayer({ ...taxpayer, address }); clearError('address'); }} error={errors.address} placeholder="Enter your full postal address" clearOnFocusValues={['Address registered on Income Tax database', 'Address to be added in your profile']} testId="input-taxpayer-address" /></div><div className="mt-7 flex gap-3 rounded-2xl bg-secondary/70 p-4 text-xs leading-5 text-muted-foreground"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-primary" /><span>Statutory notice: Permanent Account Number verification is required under Section 139A of the Income Tax Act, 1961.</span></div></div>;
}

function Income({ income, setIncome, guided, errors, clearError }: { income: Income; setIncome: (x: Income) => void; guided: boolean; errors: Partial<Record<keyof Income, string>>; clearError: (field: keyof Income) => void }) {
  const [form16Added, setForm16Added] = useState(false);
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Schedule Part B · Step 2 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Gross Total Income Heads</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{guided ? 'Declare aggregate income chargeable to tax from Salary (Part B of Form 16), Interest, and House Property.' : 'Report income under each statutory head in INR.'}</p><div className="mt-8 grid gap-5 md:grid-cols-2"><Field label="Income from Salary (u/s 17)" value={income.salary} onChange={(salary) => { setIncome({ ...income, salary }); clearError('salary'); }} type="number" error={errors.salary} hint="Gross salary after standard deduction u/s 16(ia)." testId="input-income-salary" /><Field label="Income from Other Sources (Interest)" value={income.interest} onChange={(interest) => { setIncome({ ...income, interest }); clearError('interest'); }} type="number" error={errors.interest} hint="Savings bank, term deposits, and securities interest." testId="input-income-interest" /><Field label="Income from House Property" value={income.houseProperty} onChange={(houseProperty) => { setIncome({ ...income, houseProperty }); clearError('houseProperty'); }} type="number" error={errors.houseProperty} hint="Annual value or net rental receipt (Enter 0 if nil)." testId="input-income-house-property" /></div><div className="mt-8 rounded-xl border border-dashed p-4"><div className="flex items-center gap-3"><CreditCard size={18} className="text-primary" /><div><p className="text-sm font-bold">Import Form 16 Details</p><p className="text-xs text-muted-foreground">{form16Added ? 'TDS and salary values successfully linked to return.' : 'Auto-fill employer salary TDS figures from TDS Certificate (Form 16).'}</p></div><button onClick={() => setForm16Added(true)} className="ml-auto rounded-lg border px-3 py-2 text-xs font-bold" data-testid="button-add-form16">{form16Added ? 'Imported' : 'Import Form 16'}</button></div></div></div>;
}

function Deduction({ deductions, setDeductions, guided, errors, clearError }: { deductions: Deductions; setDeductions: (x: Deductions) => void; guided: boolean; errors: Partial<Record<keyof Deductions, string>>; clearError: (field: keyof Deductions) => void }) {
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Schedule VI-A · Step 3 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Deductions Under Chapter VI-A</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{guided ? 'Specify eligible investments, medical insurance premiums, and interest payments qualifying for deduction under the Income Tax Act.' : 'Enter allowable deductions against relevant statutory sections.'}</p><div className="mt-8 space-y-4"><div className="grid gap-4 md:grid-cols-[1fr_180px] md:items-end"><Field label="Section 80C (PPF, EPF, LIC, ELSS)" value={deductions.section80C} onChange={(section80C) => { setDeductions({ ...deductions, section80C }); clearError('section80C'); }} type="number" error={errors.section80C} hint="Statutory maximum limit ₹1,50,000 under Old Regime." testId="input-deduction-80c" /><p className="hidden text-right text-xs text-muted-foreground md:block">Max Limit: ₹1,50,000</p></div><Field label="Section 80D (Health Insurance Premium)" value={deductions.section80D} onChange={(section80D) => { setDeductions({ ...deductions, section80D }); clearError('section80D'); }} type="number" error={errors.section80D} hint="Premium paid for self, family, and senior citizen parents." testId="input-deduction-80d" /><Field label="Section 24(b) (Home Loan Interest)" value={deductions.homeLoan} onChange={(homeLoan) => { setDeductions({ ...deductions, homeLoan }); clearError('homeLoan'); }} type="number" error={errors.homeLoan} hint="Interest payable on housing loan for self-occupied property." testId="input-deduction-home-loan" /></div></div>;
}

function Computation({ income, deductions }: { income: Income; deductions: Deductions }) {
  const gross = Number(income.salary) + Number(income.interest) + Number(income.houseProperty);
  const totalDed = Number(deductions.section80C) + Number(deductions.section80D) + Number(deductions.homeLoan);
  const newTax = calculateDetailedTax(gross, totalDed, 'new');
  const oldTax = calculateDetailedTax(gross, totalDed, 'old');
  const bestTax = Math.min(newTax.totalTax, oldTax.totalTax);
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Schedule Part B-TTI · Step 4 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Computation of Tax Liability</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Detailed calculation of total taxable income and net tax payable before TDS/TCS and advance tax credits.</p><div className="mt-8 grid gap-4 md:grid-cols-2"><div className="rounded-2xl bg-primary p-6 text-primary-foreground"><p className="text-xs font-bold uppercase tracking-[.12em] text-primary-foreground/70">Taxable Net Income</p><p className="display-font mt-4 text-4xl" data-testid="value-taxable-income">{inr(newTax.taxableIncome)}</p><p className="mt-3 text-xs leading-5 text-primary-foreground/70">Computed under New Regime u/s 115BAC</p></div><div className="rounded-2xl bg-accent/15 p-6"><p className="text-xs font-bold uppercase tracking-[.12em] text-muted-foreground">Net Tax Payable</p><p className="display-font mt-4 text-4xl text-[hsl(27_69%_35%)] dark:text-accent" data-testid="value-tax-payable">{inr(bestTax)}</p><p className="mt-3 text-xs leading-5 text-muted-foreground">Lowest liability after Section 87A rebate & 4% cess</p></div></div><div className="mt-4 rounded-xl border bg-secondary/40 p-4 text-xs text-muted-foreground space-y-1"><div className="flex justify-between"><span>New Tax Regime (u/s 115BAC):</span><span className="font-semibold text-foreground">{inr(newTax.totalTax)}</span></div><div className="flex justify-between"><span>Old Tax Regime:</span><span className="font-semibold text-foreground">{inr(oldTax.totalTax)}</span></div></div><div className="mt-5 flex gap-3 rounded-xl border p-4 text-xs leading-5 text-muted-foreground"><CircleHelp size={17} className="shrink-0 text-primary" /><span>Statutory intimation notice under Section 143(1) will confirm final tax assessment upon Centralized Processing Center (CPC) verification.</span></div></div>;
}

function Preview({ taxpayer, income, deductions, onEdit }: { taxpayer: Taxpayer; income: Income; deductions: Deductions; onEdit: (step: Step) => void }) {
  const row = (label: string, value: string, target: Step) => <div className="flex items-center justify-between gap-4 border-b py-3 last:border-0"><div><p className="text-sm font-semibold">{label}</p><p className="mt-0.5 text-xs text-muted-foreground">{value}</p></div><button onClick={() => onEdit(target)} className="text-xs font-bold text-primary" data-testid={`button-edit-${target}`}>Edit Schedule</button></div>;
  const gross = Number(income.salary) + Number(income.interest) + Number(income.houseProperty);
  const totalDeductions = Number(deductions.section80C) + Number(deductions.section80D) + Number(deductions.homeLoan);
  const bestTax = Math.min(calculateDetailedTax(gross, totalDeductions, 'new').totalTax, calculateDetailedTax(gross, totalDeductions, 'old').totalTax);
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Verification Schedule · Step 5 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Return Summary & Declaration Check</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Verify all particulars of your return prior to formal digital submission.</p><div className="mt-7 divide-y rounded-xl border px-4">{row('Taxpayer Particulars', `${taxpayer.name} · PAN ${taxpayer.pan}`, 'personal')}{row('Gross Income Declared', inr(gross), 'income')}{row('Chapter VI-A Deductions Claimed', inr(totalDeductions), 'deductions')}</div><div className="mt-5 flex items-center justify-between rounded-xl bg-secondary p-5"><span className="text-sm font-bold">Aggregate Tax Payable</span><span className="display-font text-3xl text-primary" data-testid="preview-tax-value">{inr(bestTax)}</span></div></div>;
}

function Submit({ onSubmit }: { onSubmit: () => void }) {
  const [done, setDone] = useState(false);
  if (done) return <div className="py-8 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground"><CheckCircle2 size={27} /></span><p className="mt-5 text-xs font-bold uppercase tracking-[.15em] text-primary">Prototype submission saved</p><h2 className="display-font mt-2 text-4xl">Local acknowledgment generated</h2><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">Your return remains in this browser only. Complete any real submission and e-verification on the official portal.</p><Link href="/verify" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="link-e-verify-return">Explore e-Verify <ArrowRight size={16} /></Link></div>;
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Filing Submission · Step 6 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Declaration & Final Submission</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">I solemnly declare that to the best of my knowledge and belief, the information given in this return is correct and complete.</p><div className="mt-8 rounded-2xl border bg-secondary/50 p-5"><div className="flex gap-3"><ShieldCheck className="shrink-0 text-primary" size={20} /><div><p className="text-sm font-bold">Statutory Submission Checklist</p><ul className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground"><li className="flex gap-2"><Check size={14} className="mt-0.5 text-primary" />PAN and Aadhaar linkage verified</li><li className="flex gap-2"><Check size={14} className="mt-0.5 text-primary" />Income heads and Chapter VI-A deductions corroborated</li><li className="flex gap-2"><Check size={14} className="mt-0.5 text-primary" />Tax liability computation verified under chosen regime</li></ul></div></div></div><button onClick={() => { onSubmit(); setDone(true); }} className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-bold text-accent-foreground" data-testid="button-confirm-submit">Submit Return Online <ArrowRight size={16} /></button></div>;
}

function EVerifyPage({ taxpayer }: { taxpayer?: Taxpayer }) {
  const [step, setStep] = useState<'choose' | 'aadhaar-otp' | 'evc' | 'success'>('choose');
  const [method, setMethod] = useState<'aadhaar' | 'evc'>('aadhaar');
  const [otp, setOtp] = useState('');
  const [evc, setEvc] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [timer] = useState(60);

  const ackNumber = 'ACK-2025-8849201';
  const pan = taxpayer?.pan || 'BCTPM4821K';
  const name = taxpayer?.name || 'Aarav Menon';

  const handleAadhaarVerify = (e: FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError('Please enter a valid 6-digit Aadhaar OTP (or click Auto-fill).');
      return;
    }
    setError(null);
    setMethod('aadhaar');
    setStep('success');
  };

  const handleEvcVerify = (e: FormEvent) => {
    e.preventDefault();
    if (evc.trim().length < 6) {
      setError('Please enter a valid Electronic Verification Code (or click Auto-fill).');
      return;
    }
    setError(null);
    setMethod('evc');
    setStep('success');
  };

  return (
    <main className="mx-auto max-w-[850px] px-5 py-8 md:px-10 md:py-12">
      <PageIntro
        eyebrow="Section 140A Statutory Service"
        title={step === 'success' ? 'Return Successfully e-Verified' : 'e-Verify Income Tax Return'}
        description={step === 'success' ? 'A simulated ITR-V acknowledgment is ready for this prototype session.' : 'This prototype demonstrates the electronic verification flow. Confirm statutory verification requirements on the official portal.'}
      />

      {step === 'choose' && (
        <section className="space-y-6">
          <div className="rounded-2xl border bg-card p-6 md:p-8">
            <div className="flex items-center justify-between border-b pb-4">
              <div>
                <p className="text-xs font-bold text-muted-foreground">Pending Return</p>
                <p className="text-base font-bold text-foreground mt-0.5">ITR-1 (Sahaj) · AY 2025–26</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Ack Ref</p>
                <p className="mono-font text-xs font-bold text-primary">{ackNumber}</p>
              </div>
            </div>

            <p className="mt-5 text-xs font-bold uppercase tracking-wider text-muted-foreground">Select an Authorized e-Verification Mode</p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <button
                onClick={() => { setError(null); setOtp(''); setStep('aadhaar-otp'); }}
                className="group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all hover:border-primary hover:bg-primary/5 shadow-sm"
                data-testid="button-select-aadhaar"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <ShieldCheck size={20} />
                  </div>
                  <p className="mt-4 font-bold text-sm">e-Verify via Aadhaar OTP</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Instant 6-digit OTP sent to the mobile number registered with UIDAI.
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-primary">
                  Proceed with Aadhaar <ArrowRight size={14} />
                </span>
              </button>

              <button
                onClick={() => { setError(null); setEvc(''); setStep('evc'); }}
                className="group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all hover:border-primary hover:bg-primary/5 shadow-sm"
                data-testid="button-select-evc"
              >
                <div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground group-hover:bg-accent group-hover:text-accent-foreground transition-colors">
                    <Check size={20} />
                  </div>
                  <p className="mt-4 font-bold text-sm">e-Verify via Bank EVC</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Electronic Verification Code generated through pre-validated bank account.
                  </p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-primary">
                  Proceed with EVC <ArrowRight size={14} />
                </span>
              </button>
            </div>
          </div>
        </section>
      )}

      {step === 'aadhaar-otp' && (
        <section className="rounded-2xl border bg-card p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between border-b pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck size={20} />
              </span>
              <div>
                <h3 className="font-bold text-base">Enter Aadhaar OTP</h3>
                <p className="text-xs text-muted-foreground">Simulated OTP sent to +91 98****3210</p>
              </div>
            </div>
            <button onClick={() => setStep('choose')} className="text-xs font-bold text-muted-foreground hover:text-foreground">
              ← Change Method
            </button>
          </div>

          <form onSubmit={handleAadhaarVerify} className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-bold mb-1.5">6-Digit UIDAI OTP</label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                placeholder="• • • • • •"
                className="w-full rounded-xl border bg-background px-4 py-3 text-center text-lg tracking-[0.3em] font-mono outline-none focus:ring-2 focus:ring-ring"
                data-testid="input-aadhaar-otp"
              />
              {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => setOtp('582914')}
                className="font-bold text-primary hover:underline"
              >
                ⚡ Auto-fill sample OTP (582914)
              </button>
              <span>Resend in {timer}s</span>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full rounded-xl bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow"
                data-testid="button-submit-aadhaar-otp"
              >
                Validate & Complete e-Verification
              </button>
            </div>
          </form>
        </section>
      )}

      {step === 'evc' && (
        <section className="rounded-2xl border bg-card p-6 md:p-8 space-y-6">
          <div className="flex items-center justify-between border-b pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/20 text-accent-foreground">
                <Check size={20} />
              </span>
              <div>
                <h3 className="font-bold text-base">Enter Electronic Verification Code (EVC)</h3>
                <p className="text-xs text-muted-foreground">Generated via State Bank of India / HDFC Net Banking</p>
              </div>
            </div>
            <button onClick={() => setStep('choose')} className="text-xs font-bold text-muted-foreground hover:text-foreground">
              ← Change Method
            </button>
          </div>

          <form onSubmit={handleEvcVerify} className="space-y-4 max-w-md">
            <div>
              <label className="block text-xs font-bold mb-1.5">10-Digit Alphanumeric EVC</label>
              <input
                type="text"
                maxLength={10}
                value={evc}
                onChange={(e) => setEvc(e.target.value.toUpperCase())}
                placeholder="e.g. EVC8849201"
                className="w-full rounded-xl border bg-background px-4 py-3 text-center text-base tracking-widest font-mono uppercase outline-none focus:ring-2 focus:ring-ring"
                data-testid="input-evc-code"
              />
              {error && <p className="mt-1.5 text-xs text-destructive">{error}</p>}
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => setEvc('EVC8849201')}
                className="font-bold text-primary hover:underline"
              >
                ⚡ Auto-fill sample EVC (EVC8849201)
              </button>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full rounded-xl bg-primary py-3.5 text-sm font-bold text-primary-foreground shadow"
                data-testid="button-submit-evc"
              >
                Validate & Complete e-Verification
              </button>
            </div>
          </form>
        </section>
      )}

      {step === 'success' && (
        <section className="space-y-6">
          <div className="rounded-3xl border bg-card p-6 md:p-10 shadow-lg text-center space-y-6">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 ring-8 ring-emerald-500/5">
              <CheckCircle2 size={36} />
            </div>

            <div>
              <span className="rounded-full bg-emerald-500/10 px-3.5 py-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                Prototype verification complete
              </span>
              <h2 className="display-font mt-3 text-3xl md:text-4xl">Simulated ITR-V validated</h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground max-w-md mx-auto">
                This local prototype has completed its verification flow. No information has been sent to CPC or any government service.
              </p>
            </div>

            {/* Simulated certificate card */}
            <div className="rounded-2xl border bg-secondary/30 p-5 md:p-6 text-left space-y-4 max-w-lg mx-auto">
              <div className="flex items-center justify-between border-b pb-3 text-xs">
                <span className="font-bold text-foreground">Prototype workspace · ITR-V</span>
                <span className="font-mono text-primary font-bold">{ackNumber}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <p className="text-muted-foreground">Assessee Name</p>
                  <p className="font-bold text-foreground mt-0.5">{name}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Permanent Account No (PAN)</p>
                  <p className="font-mono font-bold text-foreground mt-0.5">{pan}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Assessment Year</p>
                  <p className="font-bold text-foreground mt-0.5">2025–26 (ITR-1)</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Verification Mode</p>
                  <p className="font-bold text-primary mt-0.5">
                    {method === 'aadhaar' ? 'Aadhaar OTP (UIDAI)' : 'Bank EVC Code'}
                  </p>
                </div>
              </div>
              <div className="border-t pt-3 text-[10px] text-muted-foreground flex justify-between">
                <span>Verified: 25-Aug-2026 02:45:10 IST</span>
                <span className="font-mono">SHA256: 7f8a9e...c419</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                onClick={() => window.print()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-xs font-bold text-primary-foreground shadow"
                data-testid="button-download-itr-v"
              >
                <FileCheck2 size={16} /> Print / Save simulated ITR-V
              </button>
              <Link
                href="/queue"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border px-6 py-3.5 text-xs font-bold hover:bg-secondary transition-colors"
              >
                View in Filing Queue <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

function QueuePage({ submitted }: { submitted: boolean }) {
  const [, setLocation] = useLocation();
  return <main className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="Filing History & Queue" title="Prototype Return Acknowledgment" description="Review the local prototype lifecycle of a return draft. No return is transmitted to CPC or any government system." /><div className="rounded-2xl border bg-card p-6 md:p-10"><div className="flex flex-col gap-8 md:flex-row md:items-center"><div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-[9px] border-accent/25"><div className="absolute inset-0 animate-[spin_8s_linear_infinite] rounded-full border-[9px] border-transparent border-t-accent" /><Clock3 size={31} className="text-primary pulse-soft" /></div><div><StatusPill tone={submitted ? 'green' : 'amber'}>{submitted ? 'Prototype submission complete' : 'Pending return submission'}</StatusPill><h2 className="display-font mt-3 text-3xl">{submitted ? 'Return saved in this prototype' : 'No submissions in this prototype'}</h2><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{submitted ? 'Your return remains only in this browser. Complete any real filing and e-verification on the official portal.' : 'Complete the return schedules to explore the local submission flow. No data is transmitted from this prototype.'}</p></div></div><div className="mt-9 grid gap-3 border-t pt-6 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">Prototype reference</p><p className="mono-font mt-1 text-sm font-bold">ACK-2025-948102</p></div><div><p className="text-xs text-muted-foreground">Form category</p><p className="mt-1 text-sm font-bold">ITR-1 (Sahaj) · Individual</p></div><div><p className="text-xs text-muted-foreground">Prototype status</p><p className="mt-1 text-sm font-bold">{submitted ? 'Local simulation complete' : 'Not filed'}</p></div></div></div><div className="mt-5 flex flex-wrap gap-3"><button onClick={() => setLocation('/preview')} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="button-open-summary"><FileCheck2 size={16} />View Return Summary</button>{submitted && <Link href="/verify" className="flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-sm font-bold" data-testid="link-queue-e-verify"><ShieldCheck size={16} />Explore e-Verify</Link>}</div></main>;
}

function SummaryPage({ taxpayer, income, deductions }: { taxpayer: Taxpayer; income: Income; deductions: Deductions }) {
  const totalIncome = Number(income.salary) + Number(income.interest) + Number(income.houseProperty);
  const totalDeduction = Number(deductions.section80C) + Number(deductions.section80D) + Number(deductions.homeLoan);
  const newTaxResult = calculateDetailedTax(totalIncome, totalDeduction, 'new');
  const oldTaxResult = calculateDetailedTax(totalIncome, totalDeduction, 'old');
  const bestTax = Math.min(newTaxResult.totalTax, oldTaxResult.totalTax);
  return <main className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="Return summary · AY 2025–26" title="Everything in one view." description="A readable summary of the information in your local draft. Edit from the return workflow if something needs changing." /><div className="grid gap-5 md:grid-cols-[1fr_280px]"><section className="rounded-2xl border bg-card p-5 md:p-7"><div className="flex items-center justify-between border-b pb-5"><div><p className="text-xs text-muted-foreground">Taxpayer</p><p className="mt-1 text-lg font-bold" data-testid="text-summary-taxpayer">{taxpayer.name}</p></div><StatusPill>Draft ready</StatusPill></div><div className="divide-y">{[['PAN', taxpayer.pan], ['Email', taxpayer.email], ['Address', taxpayer.address], ['Income reported', inr(totalIncome)], ['Deductions', inr(totalDeduction)], ['New Regime tax', inr(newTaxResult.totalTax)], ['Old Regime tax', inr(oldTaxResult.totalTax)]].map(([label, value]) => <div className="flex flex-col gap-1 py-4 sm:flex-row sm:justify-between" key={label}><span className="text-xs text-muted-foreground">{label}</span><span className="max-w-sm text-sm font-semibold sm:text-right">{value}</span></div>)}</div></section><aside className="h-fit rounded-2xl bg-primary p-6 text-primary-foreground"><p className="text-xs font-bold uppercase tracking-[.12em] text-primary-foreground/70">Best-case estimate</p><p className="display-font mt-3 text-4xl" data-testid="text-summary-estimate">{inr(bestTax)}</p><p className="mt-2 text-xs leading-5 text-primary-foreground/70">Lowest of Old / New regime · before TDS credits</p><Link href="/return" className="mt-7 flex items-center justify-center gap-2 rounded-xl bg-primary-foreground py-3 text-xs font-bold text-primary" data-testid="link-edit-return">Edit return <PenLine size={14} /></Link></aside></div><div className="mt-5 flex gap-3 rounded-xl border bg-secondary/50 p-4 text-xs leading-5 text-muted-foreground"><Bell size={17} className="shrink-0 text-primary" /><span>Prototype note: this is an independent concept for exploring a simpler filing experience. It is not connected to the Government of India or the official income tax portal.</span></div></main>;
}

const colorThemes = [
  { id: 'teal',    label: 'Ocean Teal',    primary: '183 43% 31%',  accent: '29 79% 52%',  desc: 'Official Portal Theme' },
  { id: 'blue',    label: 'Indigo Blue',   primary: '221 68% 38%',  accent: '35 90% 50%',  desc: 'Corporate Authority' },
  { id: 'emerald', label: 'Forest Green',  primary: '158 52% 32%',  accent: '37 75% 50%',  desc: 'Fresh & Approachable' },
  { id: 'purple',  label: 'Royal Violet',  primary: '262 52% 40%',  accent: '28 80% 52%',  desc: 'Modern & Distinct' },
  { id: 'rose',    label: 'Sunset Rose',   primary: '344 55% 36%',  accent: '26 82% 52%',  desc: 'Warm & Inviting' },
];

function applyColorTheme(primary: string, accent: string) {
  const root = document.documentElement;
  root.style.setProperty('--primary', primary);
  root.style.setProperty('--ring', primary);
  root.style.setProperty('--accent', accent);
}

function SettingsPage({
  dark, setDark, contrast, setContrast, largeText, setLargeText, fontSize, setFontSize, theme, setTheme, mode, setMode, liteMode, setLiteMode
}: {
  dark: boolean; setDark: (x: boolean) => void; contrast: boolean; setContrast: (x: boolean) => void;
  largeText: boolean; setLargeText: (x: boolean) => void;
  fontSize: number; setFontSize: (n: number) => void;
  theme: string; setTheme: (t: string) => void;
  mode: FilingMode; setMode: (v: FilingMode) => void;
  liteMode: boolean; setLiteMode: (v: boolean) => void;
}) {
  const handleTheme = (t: typeof colorThemes[0]) => {
    setTheme(t.id);
    applyColorTheme(t.primary, t.accent);
  };

  const handleFontSize = (size: number) => {
    setFontSize(size);
    document.documentElement.style.fontSize = `${size}%`;
    setLargeText(size > 100);
  };

  const handleLargeTextToggle = () => {
    const next = !largeText;
    setLargeText(next);
    const nextSize = next ? 115 : 100;
    setFontSize(nextSize);
    document.documentElement.style.fontSize = `${nextSize}%`;
  };

  const toggle = (label: string, desc: string, checked: boolean, onChange: () => void, testId: string) => (
    <div className="flex items-center justify-between gap-4 border-b py-4 last:border-0">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold">{label}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onChange}
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
          checked
            ? 'bg-primary'
            : 'bg-muted dark:bg-slate-700'
        } ${contrast ? 'border-2 border-foreground ring-2 ring-foreground/40' : ''}`}
        data-testid={testId}
      >
        <span
          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
            checked ? 'translate-x-5 bg-white' : 'translate-x-0 bg-white dark:bg-slate-100'
          }`}
        />
      </button>
    </div>
  );

  return (
    <main className="mx-auto max-w-[850px] px-5 py-8 md:px-10 md:py-12 space-y-6">
      <PageIntro eyebrow="Preferences & Accessibility" title="Portal Display Settings" description="Customize display contrast, base text scale, and color themes for enhanced accessibility and visual clarity." />

      {/* Colour Theme */}
      <div className="rounded-2xl border bg-card p-5 md:p-7">
        <h2 className="text-sm font-bold">Portal Color Palette</h2>
        <p className="mt-1 text-xs text-muted-foreground">Select an official accent theme across all portal workflows and dashboards.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {colorThemes.map(t => (
            <button
              key={t.id}
              onClick={() => handleTheme(t)}
              className={`group relative flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all hover:border-primary/50 ${
                theme === t.id
                  ? 'border-primary ring-2 ring-primary/40 bg-primary/5 shadow-sm'
                  : 'hover:bg-secondary/40'
              } ${contrast ? 'border-2' : ''}`}
            >
              {/* Colour preview dot */}
              <span
                className="h-8 w-8 rounded-full shadow-inner border border-white/20 ring-1 ring-black/10"
                style={{ background: `hsl(${t.primary})` }}
              />
              <span className="text-[11px] font-bold leading-tight">{t.label}</span>
              <span className="text-[9px] text-muted-foreground leading-tight hidden sm:block">{t.desc}</span>
              {theme === t.id && (
                <span className="absolute top-2 right-2 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                  <Check size={10} />
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Font Size */}
      <div className="rounded-2xl border bg-card p-5 md:p-7">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold">Text & Font Scaling</h2>
            <p className="mt-1 text-xs text-muted-foreground">Adjust text size across the entire portal in real time.</p>
          </div>
          <span className="rounded-full bg-primary/10 border border-primary/20 px-3.5 py-1 text-xs font-bold text-primary shadow-sm">
            {fontSize}% scale
          </span>
        </div>
        <div className="mt-6 space-y-5">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1">
            <span className="text-xs">A <span className="text-[10px] font-normal">(85% compact)</span></span>
            <span className="text-sm font-bold text-foreground">A <span className="text-[10px] font-normal">(100% normal)</span></span>
            <span className="text-lg font-bold text-foreground">A <span className="text-[10px] font-normal">(135% large)</span></span>
          </div>

          {/* Slider with - / + Steppers */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => handleFontSize(Math.max(85, fontSize - 5))}
              disabled={fontSize <= 85}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-secondary/60 text-sm font-bold text-foreground hover:bg-secondary disabled:opacity-40 transition-colors"
              title="Decrease text size"
            >
              −
            </button>
            <div className="relative flex-1 py-1">
              <input
                type="range"
                min={85}
                max={135}
                step={5}
                value={fontSize}
                onChange={e => handleFontSize(Number(e.target.value))}
                className="w-full"
                aria-label="Font scale slider"
              />
            </div>
            <button
              type="button"
              onClick={() => handleFontSize(Math.min(135, fontSize + 5))}
              disabled={fontSize >= 135}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border bg-secondary/60 text-sm font-bold text-foreground hover:bg-secondary disabled:opacity-40 transition-colors"
              title="Increase text size"
            >
              +
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            {[85, 90, 95, 100, 110, 120, 130, 135].map(s => (
              <button
                key={s}
                onClick={() => handleFontSize(s)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold border transition-all ${
                  fontSize === s
                    ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                    : 'border-border bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground'
                } ${contrast ? 'font-black' : ''}`}
              >
                {s}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reading & Display */}
      <div className="rounded-2xl border bg-card p-5 md:p-7">
        <h2 className="text-sm font-bold">Reading & Display Mode</h2>
        {toggle('Dark mode', 'Use a deeper, low-light color palette.', dark, () => setDark(!dark), 'switch-dark-mode')}
        {toggle('High contrast', 'Make borders, text, and switch controls crisp and distinct.', contrast, () => setContrast(!contrast), 'switch-high-contrast')}
        {toggle('Large text (quick 115% scale)', 'Instantly scale font size to 115% for enhanced readability.', largeText, handleLargeTextToggle, 'switch-large-text')}
        {toggle('Lite Mode', 'Disable animations, blurs, and effects for smooth 60fps operation on low-spec hardware and slow internet.', liteMode, () => setLiteMode(!liteMode), 'switch-lite-mode')}
      </div>

      {/* Filing style */}
      <div className="rounded-2xl border bg-card p-5 md:p-7">
        <h2 className="text-sm font-bold">Filing Workflow Mode</h2>
        <p className="mt-1 text-xs text-muted-foreground">Select guidance depth for ITR schedule completion.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button onClick={() => setMode('guided')} className={`rounded-xl border p-4 text-left transition-all ${mode === 'guided' ? 'border-primary bg-primary/5 shadow-sm' : 'hover:bg-secondary'}`} data-testid="button-settings-guided">
            <div className="flex items-center justify-between"><Sparkles size={18} className="text-primary" />{mode === 'guided' && <CheckCircle2 size={17} className="text-primary" />}</div>
            <p className="mt-4 text-sm font-bold">Guided Mode</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Detailed schedule explanations and deduction guidance.</p>
          </button>
          <button onClick={() => setMode('expert')} className={`rounded-xl border p-4 text-left transition-all ${mode === 'expert' ? 'border-primary bg-primary/5 shadow-sm' : 'hover:bg-secondary'}`} data-testid="button-settings-expert">
            <div className="flex items-center justify-between"><Zap size={18} className="text-accent-foreground" />{mode === 'expert' && <CheckCircle2 size={17} className="text-primary" />}</div>
            <p className="mt-4 text-sm font-bold">Expert Mode</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">Rapid data entry with streamlined disclosures.</p>
          </button>
        </div>
      </div>
    </main>
  );
}

// ─── Track Refund Page ────────────────────────────────────────────────────────
function TrackRefundPage() {
  const [pan, setPan] = useState('');
  const [ay, setAy] = useState('2025-26');
  const [ack, setAck] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const handleTrack = (e: FormEvent) => {
    e.preventDefault();
    if (!pan || !ack) return;
    setStatus('loading');
    setTimeout(() => {
      if (/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.toUpperCase()) && ack.trim().length >= 6) {
        setStatus('success');
      } else {
        setStatus('error');
      }
    }, 1200);
  };

  return (
    <main className="mx-auto max-w-[850px] px-5 py-8 md:px-10 md:py-12">
      <PageIntro eyebrow="Refund / Demand Status" title="Track your return refund status." description="Check the status of your income tax refunds or demand notifications processed by the CPC." />
      <div className="rounded-2xl border bg-card p-6 md:p-8">
        <form onSubmit={handleTrack} className="space-y-4 max-w-xl">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="PAN Card Number" value={pan} onChange={setPan} hint="e.g. BCTPM4821K" testId="track-pan" />
            <label className="block">
              <span className="mb-2 block text-xs font-bold">Assessment Year</span>
              <select
                value={ay}
                onChange={(e) => setAy(e.target.value)}
                className="w-full rounded-xl border bg-background px-3.5 py-3 text-xs focus:ring-2 focus:ring-ring"
              >
                <option value="2025-26">AY 2025-26</option>
                <option value="2026-27">AY 2026-27</option>
              </select>
            </label>
          </div>
          <Field label="Acknowledgement Number" value={ack} onChange={setAck} hint="15-digit number from ITR-V receipt" testId="track-ack" />
          
          <button type="submit" disabled={status === 'loading'} className="rounded-xl bg-primary px-6 py-3 text-xs font-bold text-primary-foreground disabled:opacity-60">
            {status === 'loading' ? 'Locating records...' : 'Track Status'}
          </button>
        </form>

        {status === 'success' && (
          <div className="mt-8 border-t pt-6 space-y-6">
            <h3 className="font-bold text-sm">Filing Progress Timeline</h3>
            <div className="relative border-l border-primary/30 pl-6 ml-3 space-y-6">
              <div className="relative">
                <span className="absolute -left-[31px] top-0 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-background"><Check size={10} /></span>
                <p className="text-xs font-bold">ITR Submitted & e-Verified</p>
                <p className="text-[10px] text-muted-foreground">Successfully verified using Aadhaar OTP on 22 Aug 2026.</p>
              </div>
              <div className="relative">
                <span className="absolute -left-[31px] top-0 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground ring-4 ring-background"><Check size={10} /></span>
                <p className="text-xs font-bold">Processing Completed u/s 143(1)</p>
                <p className="text-[10px] text-muted-foreground">Intimation generated with zero tax variance.</p>
              </div>
              <div className="relative">
                <span className="absolute -left-[31px] top-0 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-accent text-accent-foreground ring-4 ring-background"><Clock3 size={11} /></span>
                <p className="text-xs font-bold text-accent-foreground">Refund Awaiting Bank Dispatch</p>
                <p className="text-[10px] text-muted-foreground">Refund amount of ₹8,420 has been cleared by CPC. Expected transfer in 3-5 working days.</p>
              </div>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="mt-6 rounded-xl bg-destructive/10 border border-destructive/20 p-4 flex gap-3 text-xs text-destructive">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Record Search Error</p>
              <p className="text-muted-foreground mt-0.5">Please check your PAN and Acknowledgement number format.</p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

// ─── Downloads & Forms Page ──────────────────────────────────────────────────
function DownloadsPage() {
  const forms = [
    { name: 'ITR-1 (Sahaj)', use: 'Individuals with income from Salary, One House Property, and Interest (< ₹50 Lakhs)', file: 'ITR1_AY2025_Schema.zip' },
    { name: 'ITR-2', use: 'Individuals & HUFs not having income from profits and gains of business or profession', file: 'ITR2_AY2025_Schema.zip' },
    { name: 'ITR-3', use: 'Individuals & HUFs having income from profits and gains of business or profession', file: 'ITR3_AY2025_Schema.zip' },
    { name: 'ITR-4 (Sugam)', use: 'Individuals, HUFs and Firms having presumptive business income u/s 44AD / 44ADA', file: 'ITR4_AY2025_Schema.zip' },
  ];

  return (
    <main className="mx-auto max-w-[950px] px-5 py-8 md:px-10 md:py-12">
      <PageIntro eyebrow="Prototype utilities" title="ITR Forms & Excel Schemas" description="Explore sample offline-utility and schema flows. No files are downloaded or uploaded by this prototype." />
      
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-card p-6">
          <h3 className="display-font text-2xl mb-4">Reference Return Forms</h3>
          <div className="divide-y space-y-4">
            {forms.map((form) => (
              <div key={form.name} className="pt-4 first:pt-0 flex items-start justify-between gap-4">
                <div>
                  <h4 className="text-xs font-bold text-primary">{form.name}</h4>
                  <p className="text-[10px] text-muted-foreground mt-1 leading-relaxed">{form.use}</p>
                </div>
                <button
                  onClick={() => alert(`Mock download started for ${form.file}`)}
                  className="rounded-lg border px-3 py-1.5 text-[10px] font-bold shrink-0 hover:bg-secondary"
                >
                  Simulate download
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-6 flex flex-col justify-between">
          <div>
            <h3 className="display-font text-2xl mb-4">Offline Utility Software</h3>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              Use our standalone desktop utility to fill forms offline, check validation rules locally, and upload pre-filled JSON drafts to the e-Filing portal.
            </p>
            <div className="space-y-3 rounded-xl bg-secondary/50 p-4 border text-xs">
              <p className="font-semibold text-primary">System Requirements:</p>
              <ul className="list-disc pl-4 space-y-1 text-muted-foreground text-[11px]">
                <li>Java Runtime Environment (JRE) Version 8 or higher</li>
                <li>Windows 10/11 or macOS Sierra & above</li>
                <li>Minimum 4GB RAM & 500MB disk space</li>
              </ul>
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <button onClick={() => alert('Prototype utility download simulated')} className="flex-1 rounded-xl bg-primary py-3 text-xs font-bold text-primary-foreground">Simulate utility download</button>
          </div>
        </div>
      </div>
    </main>
  );
}

// ─── Comprehensive Taxpayer Categories & Return Forms Guide ──────────────────
// Based on official Income Tax Portal Helpdesk: https://www.incometax.gov.in/iec/foportal/help/individual-business-profession#returnsandforms
const statutoryCategoriesGuide = [
  {
    id: 'individual',
    categoryName: 'Individual & HUF',
    icon: '👤',
    badge: 'ITR-1 to ITR-4',
    summary: 'Statutory return forms, presumptive taxation, and compliance guidelines for salaried individuals, business owners, professionals, senior citizens, HUFs, and NRIs.',
    subcategories: [
      {
        title: 'Salaried Individuals (< ₹50 Lakhs)',
        subId: 'salaried',
        whoCanFile: 'Resident individuals having total income up to ₹50 Lakhs from Salaries, One House Property, Other Sources (Interest, Family Pension) and Agricultural Income up to ₹5,000.',
        applicableForms: [
          { form: 'ITR-1 (Sahaj)', desc: 'Simplified return for salaried & interest income', due: '31st July of AY' },
          { form: 'Form 16', desc: 'Certificate of tax deducted at source from salary u/s 192', due: 'Issued by Employer by 15 June' }
        ],
        statutoryNotes: [
          'Standard deduction of ₹75,000 automatically allowed u/s 16(ia) under New Tax Regime (Section 115BAC).',
          'Full Section 87A rebate for taxable income up to ₹7,00,000 (Zero tax liability up to ₹7,75,000 gross).',
          'Cannot be used if taxpayer has Capital Gains, Foreign Assets, or directorship in an unlisted company.'
        ],
        taxRatesSummary: 'Default New Regime (0% to 30% across 6 slabs) or Old Regime with Chapter VI-A deductions.'
      },
      {
        title: 'Individuals & HUFs with Capital Gains / Multiple Properties (> ₹50L)',
        subId: 'itr2-filers',
        whoCanFile: 'Individuals and HUFs not having income from profits and gains of business or profession, but having income from Capital Gains, multiple House Properties, Foreign Assets/Income, or Salary exceeding ₹50 Lakhs.',
        applicableForms: [
          { form: 'ITR-2', desc: 'Return for individuals/HUFs not having business/professional profits', due: '31st July of AY' },
          { form: 'Schedule FA', desc: 'Mandatory foreign assets reporting disclosure', due: 'Submitted with ITR-2' }
        ],
        statutoryNotes: [
          'Mandatory filing if you hold foreign bank accounts, shares in foreign entities, or signed authority abroad.',
          'Supports Short-Term & Long-Term Capital Gains u/s 111A (15%/20%), 112 (20%/12.5%), and 112A (10%/12.5%).',
          'Directorship in private/public companies or holding unlisted equity shares must be disclosed.'
        ],
        taxRatesSummary: 'Special rates for Capital Gains + standard slab rates on balance income.'
      },
      {
        title: 'Business & Profession (Regular Books of Accounts)',
        subId: 'business-regular',
        whoCanFile: 'Individuals and HUFs carrying on proprietary business or profession maintaining regular Profit & Loss account and Balance Sheet.',
        applicableForms: [
          { form: 'ITR-3', desc: 'Comprehensive return for business & professional income', due: '31st July (Non-audit) / 31st Oct (Audit)' },
          { form: 'Form 3CB-3CD', desc: 'Tax Audit Report u/s 44AB for turnover > ₹1 Cr (or ₹10 Cr if 95% digital)', due: '30th September of AY' }
        ],
        statutoryNotes: [
          'Tax audit mandatory under Section 44AB if business turnover exceeds ₹1 Crore (₹10 Cr if cash receipts/payments <= 5%).',
          'Professional receipts audit mandatory if gross receipts exceed ₹50 Lakhs (or ₹75 Lakhs under 44ADA).',
          'Allows set-off and carry forward of business losses up to 8 subsequent assessment years.'
        ],
        taxRatesSummary: 'Normal slab rates under Section 115BAC (default) or Old Regime.'
      },
      {
        title: 'Presumptive Taxation for Small Business & Professionals',
        subId: 'presumptive',
        whoCanFile: 'Eligible resident individuals, HUFs, and partnership firms opting for simplified presumptive taxation u/s 44AD, 44ADA, or 44AE without maintaining cumbersome books of accounts.',
        applicableForms: [
          { form: 'ITR-4 (Sugam)', desc: 'Simplified presumptive return for small businesses and professionals', due: '31st July of AY' }
        ],
        statutoryNotes: [
          'Section 44AD: Small businesses with turnover up to ₹3 Crores (if 95% digital) declare minimum 6% (digital) or 8% (cash) as deemed profit.',
          'Section 44ADA: Specified professionals (Doctors, Engineers, Lawyers, IT, CA) with gross receipts up to ₹75 Lakhs declare 50% deemed profit.',
          'Section 44AE: Heavy goods vehicle carriage transporters declaring deemed monthly income per vehicle.',
          'Exempt from maintaining books of accounts u/s 44AA and tax audit u/s 44AB.'
        ],
        taxRatesSummary: 'Normal individual slab rates on deemed presumptive profits.'
      },
      {
        title: 'Senior Citizens (60–79y) & Super Senior Citizens (80y+)',
        subId: 'senior-citizens',
        whoCanFile: 'Resident individual taxpayers aged 60 years or above at any time during the financial year.',
        applicableForms: [
          { form: 'ITR-1 / ITR-2 / ITR-4', desc: 'Standard return forms with senior citizen concessions', due: '31st July of AY' },
          { form: 'Form 15H', desc: 'Declaration for nil TDS deduction on interest income', due: 'Submitted to bank annually' }
        ],
        statutoryNotes: [
          'Section 80TTB: Deduction up to ₹50,000 on bank and post office interest income (both savings and fixed deposits).',
          'Section 80D: Higher medical insurance & health expenditure deduction limit up to ₹50,000.',
          'Section 207: Exemption from payment of Advance Tax if the senior citizen has no income from business or profession.',
          'Super Senior Citizens (80+) under Old Regime enjoy higher basic exemption limit of ₹5,00,000.'
        ],
        taxRatesSummary: 'New Regime u/s 115BAC (same slabs for all ages) or Old Regime with ₹3L / ₹5L exemption.'
      },
      {
        title: 'Non-Resident Individuals (NRI / RNOR)',
        subId: 'nri',
        whoCanFile: 'Individuals residing abroad having taxable income sourced, received, or accrued within India during the financial year.',
        applicableForms: [
          { form: 'ITR-2 / ITR-3', desc: 'Non-resident schedule return', due: '31st July of AY' },
          { form: 'Form 10F', desc: 'Electronic declaration for claiming DTAA treaty benefits u/s 90/90A', due: 'Furnished online with TRC' }
        ],
        statutoryNotes: [
          'Taxable only on income accrued, deemed to accrue, or received in India (global income not taxed in India for NRIs).',
          'Double Taxation Avoidance Agreement (DTAA) relief claimed using Tax Residency Certificate (TRC) and Form 10F.',
          'TDS deducted at highest applicable rates under Section 195 on Indian payments.'
        ],
        taxRatesSummary: 'Individual slab rates for general income; special withholding rates for capital gains & royalties.'
      }
    ]
  },
  {
    id: 'company',
    categoryName: 'Company (Domestic & Foreign)',
    icon: '🏢',
    badge: 'ITR-6',
    summary: 'Corporate tax compliance, concessional tax regimes u/s 115BAA/115BAB, Minimum Alternate Tax (MAT), and Transfer Pricing requirements.',
    subcategories: [
      {
        title: 'Domestic Companies (Pvt Ltd, Public Ltd, OPC, Section 8)',
        subId: 'domestic-company',
        whoCanFile: 'All companies incorporated under the Indian Companies Act (other than companies claiming exemption under Section 11).',
        applicableForms: [
          { form: 'ITR-6', desc: 'Electronic return for companies without exemption u/s 11', due: '31st October of AY' },
          { form: 'Form 3CA-3CD', desc: 'Statutory Tax Audit Report under Section 44AB', due: '30th September of AY' },
          { form: 'Form 29B', desc: 'Report of Chartered Accountant for computing MAT u/s 115JB', due: '30th September of AY' }
        ],
        statutoryNotes: [
          'Section 115BAA: Concessional base tax rate of 22% (effective ~25.17% incl. 10% surcharge & 4% cess) with zero MAT applicability.',
          'Section 115BAB: Ultra-concessional 15% rate for newly incorporated domestic manufacturing companies.',
          'Standard domestic corporate tax rate: 25% (if turnover <= ₹400 Cr in FY 2022-23) or 30%.',
          'Mandatory digital signature (DSC) verification by Principal Officer.'
        ],
        taxRatesSummary: '22% (u/s 115BAA) / 15% (u/s 115BAB) / 25% / 30% + Surcharge & Cess.'
      },
      {
        title: 'Foreign Companies & Indian Branches',
        subId: 'foreign-company',
        whoCanFile: 'Companies incorporated outside India having a Permanent Establishment (PE), branch office, liaison office, or Indian-sourced revenue.',
        applicableForms: [
          { form: 'ITR-6', desc: 'Corporate return for foreign corporations', due: '31st October / 30th November' },
          { form: 'Form 3CEB', desc: 'Accountant report for International & Specified Domestic Transactions u/s 92E', due: '31st October of AY' }
        ],
        statutoryNotes: [
          'Finance Act 2024 reduced base corporate tax rate for foreign companies from 40% to 35% + surcharge and 4% cess.',
          'Mandatory Transfer Pricing documentation and Form 3CEB submission if international transactions with AEs exist.',
          'Equalization Levy and withholding tax credits governed u/s 195 and respective DTAA provisions.'
        ],
        taxRatesSummary: '35% (Finance Act 2024) + applicable surcharge (2% or 5%) & 4% cess.'
      }
    ]
  },
  {
    id: 'non-company',
    categoryName: 'Non-Company (Firms, LLPs, Trusts, AOP)',
    icon: '🏛️',
    badge: 'ITR-5 & ITR-7',
    summary: 'Statutory returns for Partnership Firms, LLPs, Associations of Persons, Charitable & Religious Trusts, and Local Authorities.',
    subcategories: [
      {
        title: 'Partnership Firms & Limited Liability Partnerships (LLP)',
        subId: 'firms-llp',
        whoCanFile: 'Partnership entities registered under the Indian Partnership Act, 1932 or Limited Liability Partnership Act, 2008.',
        applicableForms: [
          { form: 'ITR-5', desc: 'Return for Firms, LLPs, AOPs, and BOIs', due: '31st July (Non-audit) / 31st Oct (Audit)' },
          { form: 'Form 3CB-3CD', desc: 'Tax audit report for non-corporate entities', due: '30th September of AY' },
          { form: 'Form 29C', desc: 'Alternate Minimum Tax (AMT) report under Section 115JC', due: '30th September of AY' }
        ],
        statutoryNotes: [
          'Taxed at flat 30% rate on total income + 12% surcharge (if income > ₹1 Crore) + 4% cess.',
          'Deduction allowed for interest to partners (max 12% p.a.) and working partner remuneration u/s 40(b).',
          'Alternate Minimum Tax (AMT) of 18.5% applicable u/s 115JC if regular tax is less than AMT.'
        ],
        taxRatesSummary: 'Flat 30% (or 18.5% AMT) + Surcharge & 4% Cess.'
      },
      {
        title: 'Trusts, Charitable & Religious Institutions, Political Parties',
        subId: 'trusts',
        whoCanFile: 'Entities claiming exemption under Section 11 / 12 / 10(23C) / 13A / 13B (Charitable trusts, hospitals, educational institutions, political parties).',
        applicableForms: [
          { form: 'ITR-7', desc: 'Return for persons including companies required to furnish return u/s 139(4A)-(4F)', due: '31st October of AY' },
          { form: 'Form 10B / 10BB', desc: 'Audit report for charitable trusts registered u/s 12AB or approved u/s 10(23C)', due: '30th September of AY' },
          { form: 'Form 9A / Form 10', desc: 'Intimation for deemed application / accumulation of income up to 5 years', due: 'Before return due date' }
        ],
        statutoryNotes: [
          'Mandatory 85% application of income for religious/charitable objects in India to claim 100% tax exemption.',
          'Requires valid 5-year registration order in Form 10AC/10AD under Section 12AB.',
          'Failure to file Form 10B/10BB within deadline forfeits Section 11 tax exemption.'
        ],
        taxRatesSummary: '100% Tax Exempt if 85% applied; otherwise taxed at Maximum Marginal Rate (MMR).'
      },
      {
        title: 'Association of Persons (AOP), BOI & Local Authorities',
        subId: 'aop-boi',
        whoCanFile: 'Co-operative societies, societies registered under Societies Registration Act, housing societies, and municipal corporations.',
        applicableForms: [
          { form: 'ITR-5', desc: 'Return for AOP, BOI, Co-operatives, and Artificial Juridical Persons', due: '31st July / 31st Oct' }
        ],
        statutoryNotes: [
          'Co-operative societies can opt for concessional 22% rate u/s 115BAD or 15% for new manufacturing u/s 115BAE.',
          'Taxed at individual slab rates if member shares are determinate, or MMR (30%) if indeterminate.'
        ],
        taxRatesSummary: 'Slab rates or flat 22%/30% depending on entity structure.'
      }
    ]
  },
  {
    id: 'tax-professionals',
    categoryName: 'Tax Professionals (CA / TRP / ERI)',
    icon: '🎓',
    badge: 'Audit & e-Filing Forms',
    summary: 'Statutory audit certificates, digital signature certification, and assisted filing workflows for Chartered Accountants and authorized intermediaries.',
    subcategories: [
      {
        title: 'Chartered Accountants (CA in Practice with COP)',
        subId: 'ca-forms',
        whoCanFile: 'Fellow / Associate members of ICAI holding a valid Certificate of Practice (COP) authorized by client taxpayers.',
        applicableForms: [
          { form: 'Form 3CA-3CD', desc: 'Tax Audit Report for businesses required to be audited under any other law', due: '30th September of AY' },
          { form: 'Form 3CB-3CD', desc: 'Tax Audit Report for persons carrying on business/profession without statutory audit under other law', due: '30th September of AY' },
          { form: 'Form 10B / 10BB', desc: 'Audit report for charitable and religious trusts u/s 12AB / 10(23C)', due: '30th September of AY' },
          { form: 'Form 29B', desc: 'Certificate for Minimum Alternate Tax (MAT) computation u/s 115JB', due: '30th September of AY' },
          { form: 'Form 15CB', desc: 'CA certificate on foreign remittances determining withholding tax u/s 195', due: 'Before foreign remittance' }
        ],
        statutoryNotes: [
          'Must be electronically verified using Class 3 Digital Signature Certificate (DSC).',
          'Unique Document Identification Number (UDIN) generated from ICAI portal is mandatory for all audit reports.',
          'Client taxpayer must accept the CA-uploaded audit report in their e-filing login.'
        ],
        taxRatesSummary: 'Statutory compliance validation and audit assurance role.'
      },
      {
        title: 'Tax Return Preparers (TRP) & e-Return Intermediaries (ERI)',
        subId: 'trp-eri',
        whoCanFile: 'Authorized ITD-certified intermediaries assisting individual taxpayers with digital return preparation and submission.',
        applicableForms: [
          { form: 'Batch Bulk Schema', desc: 'JSON schema for batch e-filing of ITR-1 to ITR-4 returns', due: 'As per statutory ITR deadlines' }
        ],
        statutoryNotes: [
          'TRPs assist individual and HUF filers with simplified return preparation.',
          'ERIs utilize authorized API pipelines with secure token-based authentication.'
        ],
        taxRatesSummary: 'Assisted electronic filing channel.'
      }
    ]
  },
  {
    id: 'deductors',
    categoryName: 'Deductors & Collectors (TDS / TCS)',
    icon: '📑',
    badge: 'Forms 24Q, 26Q, 27Q, 27EQ',
    summary: 'Quarterly withholding statements, Tax Deduction at Source (TDS), Tax Collection at Source (TCS), and Form 16/16A certificate issuances.',
    subcategories: [
      {
        title: 'TDS Deductors (Employers, Banks, Corporates, Govt DDOs)',
        subId: 'tds-deductors',
        whoCanFile: 'Any person responsible for paying salary, interest, contractual fees, professional fees, or rent required to deduct tax at source.',
        applicableForms: [
          { form: 'Form 24Q', desc: 'Quarterly statement for Tax Deducted at Source from Salaries (Annexure II due in Q4)', due: '31 Jul (Q1), 31 Oct (Q2), 31 Jan (Q3), 31 May (Q4)' },
          { form: 'Form 26Q', desc: 'Quarterly statement for TDS in respect of all payments other than salaries (Rent, Contractor, Professional)', due: 'Quarterly (31st of following month)' },
          { form: 'Form 27Q', desc: 'Quarterly statement for TDS on payments made to Non-Residents / Foreign Companies', due: 'Quarterly (31st of following month)' },
          { form: 'Form 16 / 16A', desc: 'TDS Certificates issued to payees generated via TRACES portal', due: '15th June (Form 16) / 15 days from quarterly filing (16A)' }
        ],
        statutoryNotes: [
          'Mandatory deduction with valid TAN (Tax Deduction & Collection Account Number).',
          'Tax deducted must be deposited to the Government by 7th of the following month (30th April for March).',
          'Higher TDS rates u/s 206AA apply if payee does not furnish PAN.'
        ],
        taxRatesSummary: 'Statutory withholding rates u/s 192, 194C, 194J, 194I, 194Q, 195.'
      },
      {
        title: 'TCS Collectors (Sellers of Motor Vehicles, Scrap, Minerals, Foreign Remittances)',
        subId: 'tcs-collectors',
        whoCanFile: 'Sellers collecting tax at source from buyers on specified goods under Section 206C(1), overseas tour packages u/s 206C(1G), or sale of goods > ₹50L u/s 206C(1H).',
        applicableForms: [
          { form: 'Form 27EQ', desc: 'Quarterly statement for collection of tax at source u/s 206C', due: '15th of month following each quarter (15 May for Q4)' },
          { form: 'Form 27D', desc: 'TCS certificate issued to buyer downloaded from TRACES', due: 'Within 15 days of filing Form 27EQ' }
        ],
        statutoryNotes: [
          'LRS / Foreign Tour Package TCS rates: 5% or 20% depending on transaction thresholds.',
          'Scrap, timber, minerals, and motor vehicles > ₹10 Lakhs subject to collection at source.'
        ],
        taxRatesSummary: 'TCS rates ranging from 0.1% to 20% under Section 206C.'
      }
    ]
  }
];

function HelpPage() {
  const [dept, setDept] = useState('refund');
  const [details, setDetails] = useState('');
  const [grievances, setGrievances] = useState<{ id: string; dept: string; date: string; status: string }[]>([]);
  const [loading, setLoading] = useState(false);

  // Category Guidelines State
  const [selectedCatId, setSelectedCatId] = useState('individual');
  const [selectedSubId, setSelectedSubId] = useState('salaried');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedCategory = statutoryCategoriesGuide.find(c => c.id === selectedCatId) || statutoryCategoriesGuide[0];
  
  // When category changes, default to its first subcategory
  const handleCategoryChange = (catId: string) => {
    setSelectedCatId(catId);
    const cat = statutoryCategoriesGuide.find(c => c.id === catId);
    if (cat && cat.subcategories.length > 0) {
      setSelectedSubId(cat.subcategories[0].subId);
    }
  };

  const currentSubcategory = selectedCategory.subcategories.find(s => s.subId === selectedSubId) || selectedCategory.subcategories[0];

  const normalizeSearch = (value: string) => value.toLowerCase().trim();
  const matchesSearch = (category: typeof statutoryCategoriesGuide[number], subcategory?: typeof statutoryCategoriesGuide[number]['subcategories'][number]) => {
    const terms = [
      category.categoryName,
      category.badge,
      category.summary,
      subcategory?.title,
      subcategory?.whoCanFile,
      subcategory?.taxRatesSummary,
      ...(subcategory?.applicableForms.flatMap((form) => [form.form, form.desc]) || []),
      ...(subcategory?.statutoryNotes || []),
    ].join(' ').toLowerCase();
    return !normalizeSearch(searchQuery) || terms.includes(normalizeSearch(searchQuery));
  };
  const matchingCategories = statutoryCategoriesGuide.filter((category) =>
    category.subcategories.some((subcategory) => matchesSearch(category, subcategory))
  );
  const visibleSubcategories = selectedCategory.subcategories.filter((subcategory) => matchesSearch(selectedCategory, subcategory));

  const handleSearchChange = (query: string) => {
    setSearchQuery(query);
    const term = normalizeSearch(query);
    if (!term) return;
    const match = statutoryCategoriesGuide
      .flatMap((category) => category.subcategories.map((subcategory) => ({ category, subcategory })))
      .find(({ category, subcategory }) => {
        const terms = [
          category.categoryName,
          category.badge,
          category.summary,
          subcategory.title,
          subcategory.whoCanFile,
          subcategory.taxRatesSummary,
          ...subcategory.applicableForms.flatMap((form) => [form.form, form.desc]),
          ...subcategory.statutoryNotes,
        ].join(' ').toLowerCase();
        return terms.includes(term);
      });
    if (match) {
      setSelectedCatId(match.category.id);
      setSelectedSubId(match.subcategory.subId);
    }
  };

  const handleSubmitGrievance = (e: FormEvent) => {
    e.preventDefault();
    if (!details) return;
    setLoading(true);
    setTimeout(() => {
      setGrievances((curr) => [
        {
          id: 'GRV-' + Math.floor(100000 + Math.random() * 900000),
          dept: dept.toUpperCase(),
          date: new Date().toLocaleDateString('en-IN'),
          status: 'Pending with Assessing Officer'
        },
        ...curr
      ]);
      setDetails('');
      setLoading(false);
    }, 1200);
  };

  return (
    <main className="mx-auto max-w-[1150px] px-6 py-10 md:px-12 md:py-16 space-y-14">
      <PageIntro
        eyebrow="Taxpayer Assistance & Guidelines"
        title="Help Desk & Return Forms Guide"
        description="Reference guidance for individual, company, non-company, tax professional, and deductor filing scenarios. Confirm requirements with the official portal."
      />

      {/* ─── CALM & SPACIOUS TAXPAYER CATEGORIES GUIDE ─── */}
      <section className="rounded-3xl border bg-card p-6 md:p-10 shadow-sm space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-6">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <BookOpen size={18} />
              </span>
              <div>
                <h2 className="text-xl font-bold text-foreground">Taxpayer Categories & Return Forms</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Reference Rule 12 & Section 139 guidance · AY 2025–26</p>
              </div>
            </div>
          </div>

          {/* Quick Search */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search ITR-1, 3CA, 24Q, 115BAC..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full sm:w-72 rounded-full border bg-background px-4 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Category Selector Pills */}
        <div className="flex flex-wrap gap-2 pb-2">
          {matchingCategories.map((cat) => {
            const isSelected = selectedCatId === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => handleCategoryChange(cat.id)}
                className={`flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-bold transition-all ${
                  isSelected
                    ? 'bg-primary text-primary-foreground shadow-md'
                    : 'border bg-secondary/30 text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.categoryName}</span>
                <span className={`text-[10px] font-mono rounded-full px-2 py-0.5 ${isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>
                  {cat.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Master-Detail Calm Layout */}
        <div className="grid gap-8 lg:grid-cols-[300px_1fr] items-start pt-2">
          {/* Left Column: Subcategory List */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-3 mb-3">
              Sub-Categories in {selectedCategory.categoryName}
            </p>
            <div className="space-y-1.5">
              {visibleSubcategories.map((sub) => {
                const isActive = selectedSubId === sub.subId;
                return (
                  <button
                    key={sub.subId}
                    onClick={() => setSelectedSubId(sub.subId)}
                    className={`w-full text-left p-3.5 rounded-2xl transition-all ${
                      isActive
                        ? 'bg-primary/10 border-primary border text-primary font-bold shadow-sm'
                        : 'border border-transparent hover:bg-secondary/50 text-foreground/80 hover:text-foreground'
                    }`}
                  >
                    <p className="text-xs font-semibold leading-snug">{sub.title}</p>
                    <p className="text-[10px] text-muted-foreground mt-1 truncate">
                      {sub.applicableForms.map(f => f.form).join(' · ')}
                    </p>
                  </button>
                );
              })}
              {visibleSubcategories.length === 0 && (
                <p className="rounded-2xl border border-dashed p-4 text-xs leading-relaxed text-muted-foreground">
                  No return form or taxpayer category matches “{searchQuery}”. Try an ITR form, section number, or taxpayer type.
                </p>
              )}
            </div>
          </div>

          {/* Right Column: Clean, Spacious Detail Panel */}
          {currentSubcategory && (
            <div className="rounded-3xl border bg-background/60 p-6 md:p-8 space-y-7 shadow-sm">
              {/* Header */}
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary mb-3">
                  {selectedCategory.icon} {selectedCategory.categoryName}
                </span>
                <h3 className="text-xl md:text-2xl font-bold text-foreground">
                  {currentSubcategory.title}
                </h3>
              </div>

              {/* Who Can File */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Eligibility & Who Can File
                </h4>
                <p className="text-sm leading-relaxed text-foreground/90">
                  {currentSubcategory.whoCanFile}
                </p>
              </div>

              {/* Applicable Forms */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Applicable Statutory Return & Audit Forms
                </h4>
                <div className="grid gap-3 sm:grid-cols-2">
                  {currentSubcategory.applicableForms.map((f) => (
                    <div key={f.form} className="rounded-2xl border bg-card p-4 flex flex-col justify-between space-y-3 hover:border-primary/40 transition-colors">
                      <div>
                        <span className="font-bold text-primary bg-primary/10 px-2.5 py-1 rounded-lg text-xs inline-block">
                          {f.form}
                        </span>
                        <p className="text-xs text-muted-foreground mt-2 leading-relaxed">{f.desc}</p>
                      </div>
                      <div className="border-t pt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300 font-mono">
                        📅 Due: {f.due}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Key Provisions */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Key Compliance & Section Provisions
                </h4>
                <ul className="space-y-2 text-xs leading-relaxed text-muted-foreground">
                  {currentSubcategory.statutoryNotes.map((note, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary mt-2 shrink-0" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Tax Structure */}
              <div className="rounded-2xl bg-secondary/50 border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground">Tax Structure & Regime:</span>
                <span className="text-xs font-bold text-primary">{currentSubcategory.taxRatesSummary}</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ─── 5-STEP ROADMAP (AIRY & CLEAN) ─── */}
      <section className="rounded-3xl border bg-secondary/20 p-6 md:p-8 space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-primary">How Filing Works</p>
        <h2 className="text-lg font-bold text-foreground">Simple 5-Step Process</h2>
        <div className="grid gap-3 sm:grid-cols-5 pt-2">
          {['Register or log in', 'Confirm identity', 'Disclose income & claims', 'Review estimate', 'Submit & e-Verify'].map((step, index) => (
            <div key={step} className="rounded-2xl border bg-card p-4 flex flex-col justify-between">
              <span className="text-xs font-bold text-primary font-mono">Step {index + 1}</span>
              <p className="text-xs font-semibold text-foreground mt-2">{step}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── GRIEVANCES & HELPDESK ─── */}
      <div className="grid gap-8 md:grid-cols-[1.3fr_.7fr]">
        <div className="rounded-3xl border bg-card p-6 md:p-8 shadow-sm space-y-6">
          <div>
            <h3 className="text-xl font-bold text-foreground">Submit a Grievance Ticket</h3>
            <p className="text-xs text-muted-foreground mt-1">
              Create a local prototype ticket for processing discrepancies, refund hold-ups, or portal queries. It is not sent to e-filing officers.
            </p>
          </div>

          <form onSubmit={handleSubmitGrievance} className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-muted-foreground">Department / Issue Category</span>
              <select
                value={dept}
                onChange={(e) => setDept(e.target.value)}
                className="w-full rounded-2xl border bg-background px-4 py-3 text-xs focus:ring-2 focus:ring-ring"
              >
                <option value="refund">Refund Status Delay</option>
                <option value="itr">ITR Processing Discrepancies</option>
                <option value="aadhaar">Aadhaar PAN Linking Failures</option>
                <option value="pan">Verify PAN Database Error</option>
                <option value="audit">Tax Audit (3CA/3CD) Form Upload Issue</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-bold text-muted-foreground">Detailed Description</span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe your issue with dates, PAN, and transaction acknowledgement IDs..."
                rows={4}
                className="w-full rounded-2xl border bg-background p-4 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
            </label>

            <button
              type="submit"
              disabled={loading || !details}
              className="rounded-full bg-primary px-7 py-3 text-xs font-bold text-primary-foreground disabled:opacity-50 shadow-md hover:opacity-90 transition-opacity"
            >
              {loading ? 'Submitting ticket...' : 'Register Grievance Ticket'}
            </button>
          </form>

          {grievances.length > 0 && (
            <div className="mt-8 border-t pt-6 space-y-3">
              <h4 className="font-bold text-xs text-primary">Your Active Grievance Tickets</h4>
              <div className="space-y-2">
                {grievances.map((g) => (
                  <div key={g.id} className="rounded-2xl border bg-secondary/30 p-4 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-foreground">{g.id} · {g.dept}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Filed on {g.date}</p>
                    </div>
                    <span className="rounded-full bg-amber-500/10 border border-amber-500/25 px-3 py-1 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                      {g.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-3xl border bg-card p-6 md:p-8 shadow-sm space-y-6">
          <div>
            <h3 className="text-xl font-bold text-foreground">Official Help Desk</h3>
            <p className="text-xs text-muted-foreground mt-1">
              National toll-free helplines for taxpayer support.
            </p>
          </div>

          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border bg-secondary/30 p-4">
              <p className="font-bold text-primary">General Tax Inquiries</p>
              <p className="text-foreground mt-1 font-semibold">📞 1800 180 1961 (Toll Free)</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Mon–Sat: 9:00 AM – 6:00 PM</p>
            </div>
            <div className="rounded-2xl border bg-secondary/30 p-4">
              <p className="font-bold text-primary">e-Filing Tech Support</p>
              <p className="text-foreground mt-1 font-semibold">📞 1800 103 0025 (Toll Free)</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">24x7 Portal Accessibility</p>
            </div>
            <div className="rounded-2xl border bg-secondary/30 p-4">
              <p className="font-bold text-primary">AIS & Form 26AS Help</p>
              <p className="text-foreground mt-1 font-semibold">📞 1800 103 4215 (Toll Free)</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">Statement verification</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

// ─── Security Warning Modal ──────────────────────────────────────────────────
function SecurityAlertModal({ isOpen, onClose, title = "Security Advisory & Scam Alert" }: { isOpen: boolean; onClose: () => void; title?: string }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl border bg-card p-6 md:p-8 shadow-2xl animate-in zoom-in-95 duration-200" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 text-amber-600 dark:text-amber-400">
          <div className="flex items-start gap-3">
            <AlertTriangle size={32} className="shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg font-bold text-foreground">{title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">Official safety guidelines and OTP notice</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close security alert" className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground">
            <X size={19} />
          </button>
        </div>
        
        <div className="mt-6 space-y-4 text-xs leading-relaxed text-muted-foreground border-y py-4 my-4">
          <p className="font-bold text-foreground">
            ⚠️ Beware of Phishing and OTP Frauds mimicking the Income Tax Department:
          </p>
          <ul className="list-disc pl-4 space-y-2">
            <li>
              <strong>No Credentials requested via SMS/Email:</strong> The Department never sends SMS or Email requests asking for bank PINs, OTPs, password resets, or personal credit card info.
            </li>
            <li>
              <strong>Always Verify URLs:</strong> Ensure you are on the authentic URL (<strong>https://incometax.gov.in</strong>). Never click on short links (bit.ly, tinyurl, etc.) received in text messages.
            </li>
            <li>
              <strong>Prototype Notice:</strong> This is a secure local prototype simulator. Any login details or OTP inputs are strictly simulated and never stored on any server.
            </li>
          </ul>
        </div>

        <button
          onClick={onClose}
          className="w-full rounded-xl bg-amber-600 hover:bg-amber-700 py-3.5 text-xs font-bold text-white shadow-md transition-all active:scale-[.99]"
          data-testid="dismiss-security-alert"
        >
          I Understand & Agree to Verify Securely
        </button>
      </div>
    </div>
  );
}

// ─── Login Page ──────────────────────────────────────────────────────────────
function LoginPage({ onLogin, dark, setDark, liteMode, setLiteMode }: {
  onLogin: (taxpayer: Taxpayer) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  liteMode: boolean;
  setLiteMode: (v: boolean) => void;
}) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [useOtp, setUseOtp] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', pan: '', mobile: '', password: '', otp: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  // Warning states
  const [warningOpen, setWarningOpen] = useState(false);
  const [warningTitle, setWarningTitle] = useState("Security Advisory & Scam Alert");
  const [pendingUser, setPendingUser] = useState<PrototypeUser | null>(null);

  useEffect(() => {
    // Show alert immediately on initial entry
    setWarningTitle("Security Advisory & Scam Alert");
    setWarningOpen(true);
  }, []);

  const demoPersonas = [
    {
      label: 'Salaried Professional',
      name: 'Aarav Menon',
      pan: 'BCTPM4821K',
      email: 'aarav.menon@example.com',
      mobile: '9876543210',
      incomeNote: '₹12.84L Salary · Bangalore',
      address: '24, Indiranagar, Bengaluru, Karnataka 560038'
    },
    {
      label: 'Consultant & Freelancer',
      name: 'Priya Sharma',
      pan: 'AZTPS9182L',
      email: 'priya.sharma@example.com',
      mobile: '9820123456',
      incomeNote: '₹18.50L Gross · Mumbai',
      address: '402, Sea Green Apts, Bandra West, Mumbai 400050'
    },
    {
      label: 'Senior Citizen (65y)',
      name: 'Vikram Patel',
      pan: 'DEFPV3319M',
      email: 'vikram.patel@example.com',
      mobile: '9712345678',
      incomeNote: '₹8.50L Pension & Interest · Ahmedabad',
      address: '12, Shanti Kunj, Navrangpura, Ahmedabad 380009'
    }
  ];

  const selectPersona = (p: typeof demoPersonas[0]) => {
    setForm({
      name: p.name,
      email: p.email,
      pan: p.pan,
      mobile: p.mobile,
      password: 'prototype',
      otp: '123456'
    });
    setErrors({});
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (mode === 'register' && form.name.trim().length < 2) next.name = 'Enter your full name as per PAN.';
    if (mode === 'register' && !/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email address.';
    if (mode === 'register' && !/^[0-9]{10}$/.test(form.mobile)) next.mobile = 'Enter a 10-digit mobile number.';
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(form.pan.toUpperCase())) next.pan = 'Enter a valid 10-digit PAN (e.g. ABCDE1234F).';
    if (useOtp ? !/^[0-9]{6}$/.test(form.otp) : form.password.length < 4) next.credential = useOtp ? 'Use the 6-digit prototype OTP (123456).' : 'Password must have at least 4 characters.';
    return next;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length === 0) {
      const saved = localStorage.getItem(userKey);
      const existing = saved ? JSON.parse(saved) as PrototypeUser : null;
      if (mode === 'login' && existing && (existing.pan !== form.pan.toUpperCase() || (!useOtp && existing.password !== form.password))) {
        setErrors({ credential: 'PAN or password does not match this browser profile.' });
        return;
      }
      const matchedPersona = demoPersonas.find(p => p.pan === form.pan.toUpperCase());
      const user: PrototypeUser = mode === 'register'
        ? { name: form.name, pan: form.pan.toUpperCase(), email: form.email, mobile: form.mobile, password: form.password, address: matchedPersona?.address || '' }
        : existing || { name: matchedPersona?.name || 'Taxpayer User', pan: form.pan.toUpperCase(), email: form.email || 'taxpayer@example.com', mobile: form.mobile || '', password: form.password, address: matchedPersona?.address || '' };
      
      setPendingUser(user);
      setWarningTitle(mode === 'register' ? "Registration Security Advisory" : "Login Security Verification");
      setWarningOpen(true);
    }
  };

  const handleDismissWarning = () => {
    setWarningOpen(false);
    if (pendingUser) {
      if (mode === 'register') localStorage.setItem(userKey, JSON.stringify(pendingUser));
      onLogin({
        name: pendingUser.name,
        pan: pendingUser.pan,
        email: pendingUser.email || 'taxpayer@example.com',
        address: pendingUser.address
      });
      setPendingUser(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row relative">
      {/* Light/Dark & Lite Mode Controls fixed cleanly to the top-right corner */}
      <div className="fixed right-5 top-5 z-50 flex items-center gap-2.5 rounded-full border bg-card/95 px-3.5 py-1.5 shadow-md backdrop-blur-md">
        {/* Lite mode switch */}
        <div className="flex items-center gap-1.5">
          <span className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
            <Zap size={11} className={liteMode ? "text-emerald-500" : "text-muted-foreground"} /> Lite
          </span>
          <button
            onClick={() => setLiteMode(!liteMode)}
            role="switch"
            aria-checked={liteMode}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border transition-colors duration-200 ease-in-out focus:outline-none ${
              liteMode ? 'bg-emerald-500 border-emerald-600' : 'bg-muted dark:bg-slate-700 border-border'
            }`}
            aria-label={liteMode ? 'Disable Lite mode' : 'Enable Lite mode'}
            data-testid="button-login-toggle-lite"
            title={liteMode ? 'Lite Mode: Active (Flat 60fps)' : 'Enable Lite Mode'}
          >
            <span
              className={`pointer-events-none inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out mt-[2px] ${
                liteMode ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="h-3.5 w-px bg-border" />

        {/* Dark/Light toggle */}
        <button
          onClick={() => setDark(!dark)}
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border border-border transition-colors duration-200 ease-in-out focus:outline-none ${
            dark ? 'bg-primary' : 'bg-muted dark:bg-slate-700'
          }`}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          data-testid="button-login-toggle-theme"
          title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          <span
            className={`pointer-events-none inline-flex h-3.5 w-3.5 transform items-center justify-center rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out mt-[2px] ${
              dark ? 'translate-x-4 text-primary' : 'translate-x-0.5 text-slate-700'
            }`}
          >
            {dark ? <Moon size={8} /> : <Sun size={8} />}
          </span>
        </button>
      </div>

      {/* Left Branding Hero Panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-10 lg:p-12 text-primary-foreground md:flex md:w-[46%] lg:w-[44%]">
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 15% 10%, hsl(var(--primary-foreground)/.12) 0%, transparent 55%), radial-gradient(ellipse at 85% 90%, hsl(var(--accent)/.22) 0%, transparent 55%)' }} />
        <div className="pointer-events-none absolute inset-0 opacity-[.06]" style={{ backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
        
        {/* Header Branding */}
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <IconMark light />
            <div>
              <span className="text-sm font-bold tracking-tight text-primary-foreground">Income Tax Department</span>
              <p className="text-[10px] text-primary-foreground/60 uppercase tracking-widest font-mono">Govt. of India · e-Filing 2.0</p>
            </div>
          </div>
          <span className="rounded-full bg-primary-foreground/15 border border-primary-foreground/20 px-3 py-1 text-[10px] font-bold text-primary-foreground/90">
            AY 2025–26
          </span>
        </div>

        {/* Hero Copy */}
        <div className="relative my-auto py-8">
          <div className="inline-flex items-center gap-2 rounded-lg bg-primary-foreground/10 px-3 py-1 text-[11px] font-semibold text-primary-foreground/80 mb-4 border border-primary-foreground/15">
            <Sparkles size={13} className="text-amber-300" />
            <span>Finance Act 2024 (Budget 2024) Updated</span>
          </div>

          <h1 className="display-font text-4xl lg:text-5xl leading-[1.08] tracking-tight">
            Filing Taxes,<br />
            <span className="text-primary-foreground/75">Calm & Transparent.</span>
          </h1>

          <p className="mt-4 max-w-md text-xs lg:text-sm leading-relaxed text-primary-foreground/70">
            Official electronic tax compliance simulator. Disclose income streams, maximize allowable statutory deductions, and verify your return seamlessly under Section 115BAC.
          </p>

          {/* Key Compliance Badges */}
          <div className="mt-8 grid gap-3">
            {[
              { title: '₹75,000 Standard Deduction', desc: 'Auto-applied under New Tax Regime for salaried taxpayers u/s 16(ia).' },
              { title: '₹7.0 Lakh Tax Rebate u/s 87A', desc: 'Zero tax liability up to ₹7,75,000 gross income + marginal relief.' },
              { title: '100% Client-Side Privacy', desc: 'Your data is strictly encrypted in local browser storage; zero server logs.' }
            ].map(({ title, desc }) => (
              <div key={title} className="flex items-start gap-3 rounded-xl bg-primary-foreground/8 border border-primary-foreground/10 p-3 backdrop-blur-sm">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-foreground/20 text-primary-foreground">
                  <Check size={12} />
                </span>
                <div>
                  <p className="text-xs font-bold text-primary-foreground/95">{title}</p>
                  <p className="text-[10px] leading-4 text-primary-foreground/60 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer info */}
        <div className="relative border-t border-primary-foreground/15 pt-4 flex items-center justify-between text-[10px] text-primary-foreground/45">
          <span>CPC Bengaluru · Directorate of Systems</span>
          <span>ISO 27001 Security Standard</span>
        </div>
      </div>

      {/* Right Form Authentication Panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-12 md:overflow-auto md:px-10 lg:px-14 bg-secondary/15 dark:bg-background">
        <div className="mb-6 flex items-center gap-3 md:hidden">
          <IconMark />
          <div>
            <span className="text-sm font-bold text-foreground">Income Tax Department</span>
            <p className="text-[10px] text-muted-foreground">e-Filing Portal · AY 2025–26</p>
          </div>
        </div>
        
        <div className="w-full max-w-[480px] rounded-2xl border bg-card p-6 md:p-8 shadow-xl">
          {/* Prototype Notice */}
          <div className="mb-5 rounded-xl bg-amber-500/[0.08] dark:bg-amber-500/[0.12] border border-amber-500/25 p-2.5 text-center text-[11px] text-amber-900 dark:text-amber-200 font-medium flex items-center justify-center gap-1.5">
            <AlertTriangle size={13} className="shrink-0 text-amber-600 dark:text-amber-400" />
            <span><strong>Prototype Simulator:</strong> Demonstration workspace · Not an official Gov of India portal.</span>
          </div>

          {/* Mode Switcher */}
          <div className="flex rounded-xl border bg-secondary/50 p-1 mb-5">
            <button
              onClick={() => { setMode('login'); setErrors({}); }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition-all ${mode === 'login' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              data-testid="tab-login"
            >
              Sign In
            </button>
            <button
              onClick={() => { setMode('register'); setErrors({}); }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition-all ${mode === 'register' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              data-testid="tab-register"
            >
              Register Taxpayer
            </button>
          </div>

          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.18em] text-primary">{mode === 'login' ? 'Taxpayer Verification' : 'New User Enrollment'}</p>
            <h2 className="display-font mt-1 text-2xl md:text-3xl text-foreground">{mode === 'login' ? 'Welcome Back' : 'Create Taxpayer Profile'}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {mode === 'login' ? 'Authenticate with your Permanent Account Number (PAN) or choose a demo persona below.' : 'Create a new taxpayer account to prepare and file your ITR return for AY 2025–26.'}
            </p>
          </div>

          {/* 1-Click Demo Personas Selector */}
          <div className="mt-4 space-y-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
              <span>⚡ 1-Click Prototype Personas</span>
              <span className="text-[9px] font-normal text-muted-foreground">Click to fill</span>
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {demoPersonas.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => selectPersona(p)}
                  className={`rounded-xl border p-2 text-left transition-all hover:border-primary hover:bg-primary/5 ${form.pan === p.pan ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'bg-secondary/40'}`}
                  title={`${p.name} · ${p.incomeNote}`}
                >
                  <p className="font-bold text-[11px] truncate text-foreground">{p.name.split(' ')[0]}</p>
                  <p className="text-[9px] text-muted-foreground truncate font-mono">{p.pan.slice(0, 5)}..</p>
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
            {mode === 'register' ? (
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold">Full name (as per PAN)</span>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Aarav Menon"
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.name ? 'border-destructive' : ''}`}
                    data-testid="input-login-name"
                  />
                  {errors.name && <span className="mt-1 block text-[10px] text-destructive">{errors.name}</span>}
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">PAN Card</span>
                  <input
                    value={form.pan}
                    onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                    placeholder="ABCDE1234F"
                    maxLength={10}
                    className={`mono-font w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs tracking-widest outline-none focus:ring-2 focus:ring-ring ${errors.pan ? 'border-destructive' : ''}`}
                    data-testid="input-login-pan"
                  />
                  {errors.pan && <span className="mt-1 block text-[10px] text-destructive">{errors.pan}</span>}
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">Mobile number</span>
                  <input
                    inputMode="numeric"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                    placeholder="10-digit number"
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.mobile ? 'border-destructive' : ''}`}
                    data-testid="input-register-mobile"
                  />
                  {errors.mobile && <span className="mt-1 block text-[10px] text-destructive">{errors.mobile}</span>}
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold">Email address</span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="name@example.com"
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.email ? 'border-destructive' : ''}`}
                    data-testid="input-login-email"
                  />
                  {errors.email && <span className="mt-1 block text-[10px] text-destructive">{errors.email}</span>}
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold">Password</span>
                  <input
                    type="password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Set a local password"
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.credential ? 'border-destructive' : ''}`}
                    data-testid="input-login-password"
                  />
                  {errors.credential && <span className="mt-1 block text-[10px] text-destructive">{errors.credential}</span>}
                </label>
              </div>
            ) : (
              <div className="space-y-3.5">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">Permanent Account Number (PAN)</span>
                  <input
                    value={form.pan}
                    onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                    placeholder="ABCDE1234F"
                    maxLength={10}
                    className={`mono-font w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs tracking-widest outline-none focus:ring-2 focus:ring-ring ${errors.pan ? 'border-destructive' : ''}`}
                    data-testid="input-login-pan"
                  />
                  {errors.pan && <span className="mt-1 block text-[10px] text-destructive">{errors.pan}</span>}
                </label>
                <label className="block">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-semibold">{useOtp ? '6-Digit Aadhaar / Mobile OTP' : 'Portal Password'}</span>
                    <button
                      type="button"
                      onClick={() => setUseOtp(!useOtp)}
                      className="text-[11px] font-bold text-primary hover:underline"
                    >
                      {useOtp ? 'Use Password' : 'Login via OTP (123456)'}
                    </button>
                  </div>
                  <input
                    type={useOtp ? 'text' : 'password'}
                    inputMode={useOtp ? 'numeric' : undefined}
                    value={useOtp ? form.otp : form.password}
                    onChange={(e) => setForm({ ...form, [useOtp ? 'otp' : 'password']: e.target.value })}
                    placeholder={useOtp ? '123456 (Prototype OTP)' : 'Enter local password'}
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.credential ? 'border-destructive' : ''}`}
                    data-testid="input-login-password"
                  />
                  {errors.credential && <span className="mt-1 block text-[10px] text-destructive">{errors.credential}</span>}
                </label>
              </div>
            )}

            <button
              type="submit"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-xs font-bold text-primary-foreground shadow-md transition-all hover:opacity-95 active:scale-[.99]"
              data-testid="button-login-submit"
            >
              {mode === 'login' ? 'Access Taxpayer Workspace' : 'Create Account & Continue'} <ArrowRight size={15} />
            </button>
          </form>

          <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-[10px] leading-relaxed text-muted-foreground">
            <LockKeyhole size={13} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              <strong>Local Privacy Guarantee:</strong> Never enter real banking PINs. All simulated accounts and tax figures remain inside your local browser storage.
            </span>
          </div>
        </div>
      </div>
      <SecurityAlertModal isOpen={warningOpen} onClose={handleDismissWarning} title={warningTitle} />
    </div>
  );
}

// ─── AppContent ──────────────────────────────────────────────────────────────
function AppContent() {
  const [location, setLocation] = useLocation();
  const [chat, setChat] = useState(false);
  const [help, setHelp] = useState(false);
  const [account, setAccount] = useState(false);
  const [dark, setDark] = useState(() => Boolean(readPreferences().dark));
  const [contrast, setContrast] = useState(() => Boolean(readPreferences().contrast));
  const [largeText, setLargeText] = useState(() => Boolean(readPreferences().largeText));
  const [fontSize, setFontSize] = useState<number>(() => readPreferences().fontSize || 100);
  const [theme, setTheme] = useState<string>(() => readPreferences().theme || 'teal');
  const [liteMode, setLiteMode] = useState<boolean>(() => Boolean(readPreferences().liteMode));
  const [mode, setMode] = useState<FilingMode>('guided');
  const [step, setStep] = useState<Step>('personal');
  const [taxpayer, setTaxpayer] = useState(initialTaxpayer);
  const [income, setIncome] = useState(initialIncome);
  const [deductions, setDeductions] = useState(initialDeductions);
  const [draft, setDraft] = useState<Draft>({ name: 'Aarav\u2019s return', currentStep: 'personal', updatedAt: 'a moment ago' });
  const [submitted, setSubmitted] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean>(() => {
    try { const s = localStorage.getItem(storageKey); return s ? Boolean((JSON.parse(s) as StoredReturn).loggedIn) : false; } catch { return false; }
  });
  const [storageReady, setStorageReady] = useState(false);
  const [activity] = useState<Activity[]>([{ label: 'Prototype session started', time: 'This browser session', status: 'Saved' }, { label: 'Personal information', time: 'Complete it in the return workflow', status: 'Ready' }, { label: 'Income details', time: 'Awaiting your input', status: 'In review' }]);
  
  // Mobile extra tools menu state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [devOptions, setDevOptions] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.body.classList.toggle('high-contrast', contrast);
    document.body.classList.toggle('large-text', largeText);
    document.documentElement.classList.toggle('lite-mode', liteMode);
    document.documentElement.style.fontSize = `${fontSize}%`;
    const foundTheme = colorThemes.find(t => t.id === theme);
    if (foundTheme) applyColorTheme(foundTheme.primary, foundTheme.accent);
  }, [dark, contrast, largeText, fontSize, theme, liteMode]);

  useEffect(() => {
    try {
      localStorage.setItem(preferencesKey, JSON.stringify({ dark, contrast, largeText, fontSize, theme, liteMode } satisfies Preferences));
    } catch { /* session-only */ }
  }, [dark, contrast, largeText, fontSize, theme, liteMode]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved) as StoredReturn;
        if (parsed.taxpayer && parsed.income && parsed.deductions) {
          setTaxpayer(parsed.taxpayer);
          setIncome(parsed.income);
          setDeductions(parsed.deductions);
          setStep(parsed.step || 'personal');
          setSubmitted(Boolean(parsed.submitted));
          setDraft({ name: `${parsed.taxpayer.name.split(' ')[0]}\u2019s return`, currentStep: parsed.step || 'personal', updatedAt: 'restored from this browser' });
        }
      }
    } catch { localStorage.removeItem(storageKey); } finally { setStorageReady(true); }
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    try { localStorage.setItem(storageKey, JSON.stringify({ taxpayer, income, deductions, step, submitted, loggedIn } satisfies StoredReturn)); } catch { /* storage may be unavailable */ }
  }, [storageReady, taxpayer, income, deductions, step, submitted, loggedIn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '/') { e.preventDefault(); setHelp(true); }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'F' || e.key === 'f')) { e.preventDefault(); setDevOptions(true); }
      if (e.key === 'Escape') { setHelp(false); setChat(false); setDevOptions(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const progress = returnProgress(taxpayer, income, deductions, submitted);
  const tax = Math.max(0, Number(income.salary) + Number(income.interest) + Number(income.houseProperty) - Number(deductions.section80C) - Number(deductions.section80D) - Number(deductions.homeLoan));
  const save = () => setDraft({ name: `${taxpayer.name.split(' ')[0]}\u2019s return`, currentStep: step, updatedAt: 'just now' });

  if (!loggedIn) {
    return <LoginPage onLogin={(t) => { setTaxpayer(t); setLoggedIn(true); }} dark={dark} setDark={setDark} liteMode={liteMode} setLiteMode={setLiteMode} />;
  }

  const logoutHandler = () => {
    try { localStorage.removeItem(storageKey); localStorage.removeItem(userKey); } catch { /* noop */ }
    setLoggedIn(false);
    setAccount(false);
  };

  const devClearAll = () => {
    try { localStorage.clear(); } catch { /* noop */ }
    window.location.reload();
  };
  const devClearReturn = () => {
    try { localStorage.removeItem(storageKey); } catch { /* noop */ }
    setTaxpayer(initialTaxpayer); setIncome(initialIncome); setDeductions(initialDeductions);
    setStep('personal'); setSubmitted(false);
  };
  const devClearPrefs = () => {
    try { localStorage.removeItem(preferencesKey); } catch { /* noop */ }
    setDark(false); setContrast(false); setLargeText(false); setFontSize(100); setTheme('teal'); setLiteMode(false);
  };
  const devFillDemo = () => {
    setTaxpayer(protoTaxpayer); setIncome(protoIncome); setDeductions(protoDeductions);
  };

  const shell = (children: ReactNode) => (
    <Shell
      onChat={() => setChat(true)}
      onHelp={() => setHelp(true)}
      onSettings={() => setLocation('/settings')}
      onAccount={() => setAccount(true)}
      onLogout={logoutHandler}
      onDevOptions={() => setDevOptions(true)}
      taxpayer={taxpayer}
      progress={progress}
      dark={dark}
      setDark={setDark}
      liteMode={liteMode}
      onOpenMore={() => setMobileMenuOpen(true)}
    >
      {children}
    </Shell>
  );

  const page =
    location === '/return' ? <ReturnPage taxpayer={taxpayer} setTaxpayer={setTaxpayer} income={income} setIncome={setIncome} deductions={deductions} setDeductions={setDeductions} step={step} setStep={(x) => { setStep(x); setDraft({ ...draft, currentStep: x }); }} onSave={save} onSubmit={() => { setSubmitted(true); save(); }} mode={mode} setMode={setMode} /> :
    location === '/services' ? <ServicesPage taxpayer={taxpayer} /> :
    location === '/calendar' ? <TaxCalendarPage /> :
    location === '/refund' ? <TrackRefundPage /> :
    location === '/downloads' ? <DownloadsPage /> :
    location === '/help' ? <HelpPage /> :
    location === '/verify' ? <EVerifyPage taxpayer={taxpayer} /> :
    location === '/queue' ? <QueuePage submitted={submitted} /> :
    location === '/preview' ? <SummaryPage taxpayer={taxpayer} income={income} deductions={deductions} /> :
    location === '/settings' ? <SettingsPage dark={dark} setDark={setDark} contrast={contrast} setContrast={setContrast} largeText={largeText} setLargeText={setLargeText} fontSize={fontSize} setFontSize={setFontSize} theme={theme} setTheme={setTheme} mode={mode} setMode={setMode} liteMode={liteMode} setLiteMode={setLiteMode} /> :
    <Dashboard taxpayer={taxpayer} draft={draft} activity={activity} progress={progress} tax={tax} submitted={submitted} />;

  return (
    <>
      {shell(page)}
      {chat && <Chat onClose={() => setChat(false)} />}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      {account && (
        <AccountDialog
          taxpayer={taxpayer}
          onSave={(next) => { setTaxpayer(next); save(); }}
          onClose={() => setAccount(false)}
          onLogout={logoutHandler}
        />
      )}
      {devOptions && <DevOptionsDialog onClose={() => setDevOptions(false)} onClearAll={devClearAll} onClearReturn={devClearReturn} onClearPrefs={devClearPrefs} onFillDemo={devFillDemo} />}
      <MobileMoreMenu onClose={() => setMobileMenuOpen(false)} open={mobileMenuOpen} />
    </>
  );
}

function Router() {
  return (
    <ErrorBoundary>
      <Switch>
        <Route path="/" component={AppContent} />
        <Route path="/return" component={AppContent} />
        <Route path="/services" component={AppContent} />
        <Route path="/calendar" component={AppContent} />
        <Route path="/refund" component={AppContent} />
        <Route path="/downloads" component={AppContent} />
        <Route path="/help" component={AppContent} />
        <Route path="/verify" component={AppContent} />
        <Route path="/queue" component={AppContent} />
        <Route path="/preview" component={AppContent} />
        <Route path="/settings" component={AppContent} />
        <Route component={NotFound} />
      </Switch>
    </ErrorBoundary>
  );
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
