import { useEffect, useMemo, useState, type ReactNode, type FormEvent } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, Router as WouterRouter, useLocation } from 'wouter';
import {
  ArrowLeft, ArrowRight, Bell, BookOpen, Bot, CalendarDays, Check, CheckCircle2,
  CircleHelp, Clock3, CreditCard, FileCheck2, FileText, Home, Landmark, LockKeyhole,
  Menu, MessageCircle, Moon, MoreHorizontal, PenLine, Search, Send,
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
type Preferences = { dark: boolean; contrast: boolean; largeText: boolean };
type PrototypeUser = Taxpayer & { mobile: string; password: string };

const steps: { id: Step; label: string; hint: string }[] = [
  { id: 'personal', label: 'Personal Info', hint: 'Your identity and contact details' },
  { id: 'income', label: 'Income Details', hint: 'Salary, interest and property income' },
  { id: 'deductions', label: 'Deductions', hint: 'Investments and eligible deductions' },
  { id: 'computation', label: 'Tax Computation', hint: 'A clear view of your estimate' },
  { id: 'preview', label: 'Preview', hint: 'Check everything before filing' },
  { id: 'submit', label: 'Submit', hint: 'Finish your return securely' },
];

const initialTaxpayer: Taxpayer = { name: 'Aarav Menon', pan: 'BCTPM4821K', email: 'aarav.menon@example.com', address: '24, Indiranagar, Bengaluru, Karnataka 560038' };
const initialIncome: Income = { salary: '1284000', interest: '18400', houseProperty: '0' };
const initialDeductions: Deductions = { section80C: '120000', section80D: '24000', homeLoan: '0' };
const storageKey = 'nivara-tax-return-v1';
const preferencesKey = 'nivara-preferences-v1';
const waitlistKey = 'nivara-prototype-waitlist-v1';
const userKey = 'india-income-tax-prototype-user-v1';

function readPreferences(): Preferences {
  try { return JSON.parse(localStorage.getItem(preferencesKey) || '{}') as Preferences; } catch { return { dark: false, contrast: false, largeText: false }; }
}

function validateTaxpayer(taxpayer: Taxpayer): FormErrors {
  const errors: FormErrors = {};
  if (taxpayer.name.trim().length < 2) errors.name = 'Enter your name as it appears on your PAN.';
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(taxpayer.pan)) errors.pan = 'Use a valid 10-character PAN (for example, ABCDE1234F).';
  if (!/^\S+@\S+\.\S+$/.test(taxpayer.email)) errors.email = 'Enter a valid email address.';
  if (taxpayer.address.trim().length < 10) errors.address = 'Enter your current postal address.';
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

function Header({ onMenu, onChat, onHelp, onAccount, taxpayer, dark, setDark }: {
  onMenu: () => void; onChat: () => void; onHelp: () => void; onAccount: () => void;
  taxpayer: Taxpayer; dark: boolean; setDark: (v: boolean) => void;
}) {
  const initials = taxpayer.name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b bg-background/95 px-4 backdrop-blur md:px-8">
      <div className="flex items-center gap-3">
        <button className="rounded-lg p-2 md:hidden" onClick={onMenu} aria-label="Open navigation" data-testid="button-open-navigation"><Menu size={21} /></button>
        <Link href="/" className="flex items-center gap-3" data-testid="link-brand-home">
          <IconMark />
          <span className="hidden text-sm font-bold tracking-tight sm:block">India Income Tax <span className="font-normal text-muted-foreground">e-Filing Portal</span></span>
        </Link>
      </div>
      <div className="flex items-center gap-1.5 sm:gap-3">
        <span className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex"><LockKeyhole size={13} /> Secure Assessment Year 2025–26</span>
        <button className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground" onClick={onHelp} aria-label="Keyboard shortcuts and help" data-testid="button-open-help"><CircleHelp size={19} /></button>
        <button className="rounded-lg p-2 text-muted-foreground hover:bg-secondary hover:text-foreground" onClick={onChat} aria-label="Open Nirvana assistant" data-testid="button-open-chat"><MessageCircle size={19} /></button>
        <button
          onClick={() => setDark(!dark)}
          className={`relative flex h-7 w-[52px] shrink-0 items-center rounded-full border p-1 transition-all duration-300 ${dark ? 'border-primary/40 bg-primary/15' : 'border-border bg-secondary'}`}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          data-testid="button-toggle-theme"
        >
          <span className={`flex h-5 w-5 items-center justify-center rounded-full text-xs shadow-sm transition-all duration-300 ${dark ? 'translate-x-[24px] bg-primary text-primary-foreground' : 'translate-x-0 bg-card text-foreground'}`}>
            {dark ? <Moon size={11} /> : <Sun size={11} />}
          </span>
        </button>
        <button
          onClick={onAccount}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-card bg-primary text-sm font-bold text-primary-foreground shadow-md ring-2 ring-primary/35 transition-all hover:ring-4 hover:ring-primary/55"
          aria-label="Edit account details"
          data-testid="button-open-account"
        >
          {initials}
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
    { href: '/calendar', label: 'Tax Calendar & Deadlines', icon: CalendarDays },
    { href: '/refund', label: 'Track Refund Status', icon: FileSearch },
    { href: '/downloads', label: 'Forms & Downloads', icon: BookOpen },
    { href: '/help', label: 'Grievances & Help', icon: CircleHelp },
    { href: '/queue', label: 'My Submissions', icon: Clock3 }
  ];

  return (
    <>
      <div className={`${open ? 'fixed inset-0 z-40 bg-foreground/30' : 'hidden'} md:hidden`} onClick={onClose} aria-hidden="true" />
      <aside className={`${open ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r bg-card px-4 py-5 transition-transform md:static md:z-auto md:translate-x-0`}>
        <div className="mb-6 flex items-center justify-between px-2 md:hidden">
          <span className="text-sm font-bold">Portal Navigation</span>
          <button onClick={onClose} aria-label="Close navigation" data-testid="button-close-navigation"><X size={19} /></button>
        </div>
        <div className="mb-6 rounded-2xl border bg-secondary/60 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[.12em] text-primary"><Sparkles size={14} /> FY 2024–25</div>
          <p className="text-xs font-bold">Tax Return Progress</p>
          <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-background">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-2 text-[10px] font-medium text-muted-foreground">{progress}% of Return Complete</p>
        </div>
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
              {href === '/return' && <span className="ml-auto rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-bold text-accent-foreground">{progress}%</span>}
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
  return <section className="fixed bottom-20 right-4 z-50 flex w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border bg-card shadow-xl md:bottom-5 md:right-6" aria-label="Nirvana assistant">
    <div className="flex items-center justify-between bg-primary px-4 py-3 text-primary-foreground"><div className="flex items-center gap-2"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-foreground/15"><Bot size={18} /></span><div><p className="text-sm font-bold">Nirvana</p><p className="text-[10px] text-primary-foreground/70">Your prototype filing guide</p></div></div><button onClick={onClose} aria-label="Close chat" data-testid="button-close-chat"><X size={18} /></button></div>
    <div className="max-h-64 space-y-3 overflow-auto p-4 text-xs" aria-live="polite"><div className="max-w-[86%] rounded-xl rounded-tl-sm bg-secondary p-3 leading-5">Hello. I can explain a tax term, help you find a form field, or describe your estimate.</div>{messages.map((item, i) => <div key={i} className={`${item.user ? 'ml-auto rounded-tr-sm bg-primary/10' : 'rounded-tl-sm bg-secondary'} max-w-[86%] rounded-xl p-3 leading-5`}>{item.text}</div>)}{messages.length === 0 && <div className="flex flex-wrap gap-2"><button onClick={() => { setMessage('How to e-Verify?'); }} className="rounded-full border px-2 py-1 text-[10px]">How to e-Verify?</button><button onClick={() => { setMessage('When is the deadline?'); }} className="rounded-full border px-2 py-1 text-[10px]">When is the deadline?</button><button onClick={() => { setMessage('How to track refund?'); }} className="rounded-full border px-2 py-1 text-[10px]">Track refund</button></div>}</div>
    <form className="flex gap-2 border-t p-3" onSubmit={(e) => { e.preventDefault(); send(); }}><input value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ask Nirvana a question" className="min-w-0 flex-1 rounded-lg border bg-background px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-ring" aria-label="Your question for Nirvana" data-testid="input-chat-message" /><button className="rounded-lg bg-accent px-3 text-accent-foreground" aria-label="Send question" data-testid="button-send-chat"><Send size={15} /></button></form>
  </section>;
}

const faqs = [
  { q: "What is Assessment Year (AY) vs Financial Year (FY)?", a: "Financial Year (FY) is the year you earn income (e.g. 1 April 2024 to 31 March 2025). Assessment Year (AY) is the following year when the income is evaluated and taxed (AY 2025-26)." },
  { q: "What is the standard deduction limit?", a: "Under the New Tax Regime (u/s 115BAC) for AY 2025-26, standard deduction is ₹75,000. Under the Old Regime, it is ₹50,000." },
  { q: "What is the Section 80C limit?", a: "Under the Old Regime, Section 80C allows a deduction of up to ₹1,50,000 for PPF, PF, Life Insurance, ELSS, and school fees. No 80C is allowed under the New Regime." },
  { q: "How to link PAN and Aadhaar?", a: "Navigate to the 'Verify PAN & Aadhaar' tab on the dashboard, input your 10-char PAN and 12-digit Aadhaar UID, and click 'Link Aadhaar'." },
  { q: "How do I e-Verify my return?", a: "After submission, you must e-verify within 30 days using Aadhaar OTP, EVC (Electronic Verification Code via bank account), or Net Banking." }
];

function HelpDialog({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [selectedFaq, setSelectedFaq] = useState<number | null>(null);

  const filteredFaqs = faqs.filter(faq => 
    faq.q.toLowerCase().includes(search.toLowerCase()) || 
    faq.a.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/45 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Help and Support Center">
      <div className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-2xl flex flex-col max-h-[90dvh] overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-start justify-between border-b pb-4 mb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">e-Filing Assistant</p>
            <h2 className="display-font mt-1 text-2xl">Help & Support Desk</h2>
          </div>
          <button onClick={onClose} aria-label="Close help center" className="rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground" data-testid="button-close-help">
            <X size={19} />
          </button>
        </div>

        {/* Content Scroll Area */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-6 scrollbar-thin">
          
          {/* Section 1: Helpdesk Helpline Numbers */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">Official Helpdesk Helplines</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border bg-secondary/30 p-3.5 space-y-1 text-xs">
                <p className="font-bold text-primary flex items-center gap-1.5">
                  <Landmark size={14} /> Tax Inquiries
                </p>
                <p className="font-semibold text-foreground">📞 1800 180 1961</p>
                <p className="text-[10px] text-muted-foreground">Toll-Free · Mon-Sat 9AM - 6PM</p>
              </div>
              <div className="rounded-xl border bg-secondary/30 p-3.5 space-y-1 text-xs">
                <p className="font-bold text-primary flex items-center gap-1.5">
                  <Settings size={14} /> Technical Support
                </p>
                <p className="font-semibold text-foreground">📞 1800 103 0025</p>
                <p className="text-[10px] text-muted-foreground">Toll-Free · 24/7 Portal Support</p>
              </div>
            </div>
          </div>

          {/* Section 2: Interactive FAQ Search */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">Filing Advisory FAQs</h3>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 text-muted-foreground" size={14} />
              <input 
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search FAQs (e.g. AY, limit, 80C...)"
                className="w-full rounded-xl border bg-background pl-9 pr-4 py-2 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            
            <div className="space-y-2 max-h-48 overflow-y-auto border rounded-xl p-2 bg-secondary/15">
              {filteredFaqs.map((faq, i) => (
                <div key={i} className="border-b last:border-0 pb-2 mb-2 last:pb-0 last:mb-0">
                  <button 
                    onClick={() => setSelectedFaq(selectedFaq === i ? null : i)}
                    className="w-full text-left font-bold text-xs hover:text-primary transition-colors py-1 flex items-center justify-between"
                  >
                    <span>{faq.q}</span>
                    <span className="text-[10px] text-muted-foreground">{selectedFaq === i ? '▲' : '▼'}</span>
                  </button>
                  {selectedFaq === i && (
                    <p className="text-[11px] leading-relaxed text-muted-foreground mt-1 bg-card p-2 rounded border">
                      {faq.a}
                    </p>
                  )}
                </div>
              ))}
              {filteredFaqs.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">No matching FAQs found.</p>
              )}
            </div>
          </div>

          {/* Section 3: Keyboard Shortcuts */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">Quick Keyboard Shortcuts</h3>
            <div className="space-y-1.5">
              {[
                ['⌘ / Ctrl + /', 'Open this help center panel'],
                ['Enter', 'Move down to the next text field'],
                ['Escape', 'Close any active dialog/modal panel']
              ].map(([key, value]) => (
                <div key={key} className="flex items-center justify-between rounded-lg bg-secondary/40 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">{value}</span>
                  <kbd className="rounded border bg-card px-2 py-0.5 mono-font text-[10px]">{key}</kbd>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Footer button */}
        <button 
          onClick={onClose}
          className="mt-6 w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground transition-all hover:opacity-90"
          data-testid="button-dismiss-help"
        >
          Close Help Center
        </button>

      </div>
    </div>
  );
}

function AccountDialog({ taxpayer, onSave, onClose, onLogout }: { taxpayer: Taxpayer; onSave: (taxpayer: Taxpayer) => void; onClose: () => void; onLogout: () => void }) {
  const [form, setForm] = useState(taxpayer);
  const [errors, setErrors] = useState<FormErrors>({});
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const initials = form.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const save = () => { const next = validateTaxpayer(form); setErrors(next); if (Object.keys(next).length === 0) { onSave(form); onClose(); } };
  
  if (showLogoutConfirm) return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-xl space-y-4">
        <h2 className="text-lg font-bold">Sign out of prototype?</h2>
        <p className="text-xs text-muted-foreground leading-relaxed">Your draft data will be cleared from this browser. You can register again to start fresh.</p>
        <div className="flex gap-3 pt-2">
          <button onClick={() => setShowLogoutConfirm(false)} className="flex-1 rounded-xl border py-2.5 text-xs font-bold">Cancel</button>
          <button onClick={onLogout} className="flex-1 rounded-xl bg-destructive py-2.5 text-xs font-bold text-destructive-foreground">Sign out</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/30 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="account-title">
      <div className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground ring-2 ring-primary/30">{initials}</span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[.14em] text-primary">Local profile</p>
              <h2 id="account-title" className="display-font mt-0.5 text-2xl">{form.name}</h2>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close account details" className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"><X size={19} /></button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">These details are saved only in this browser for this prototype.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Full name" value={form.name} onChange={(name) => setForm({ ...form, name })} error={errors.name} testId="input-account-name" />
          <Field label="PAN" value={form.pan} onChange={(pan) => setForm({ ...form, pan: pan.toUpperCase() })} error={errors.pan} testId="input-account-pan" />
          <Field label="Email address" value={form.email} onChange={(email) => setForm({ ...form, email })} error={errors.email} type="email" testId="input-account-email" />
          <Field label="Current address" value={form.address} onChange={(address) => setForm({ ...form, address })} error={errors.address} testId="input-account-address" />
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
            Official secure prototype e-Filing portal for Assessment Year 2025–26. Simulated data remains strictly inside your local browser.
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
        <p>© 2026 Income Tax Department, Government of India. Prototype Workspace Concept.</p>
        <p className="flex items-center gap-1.5">
          <LockKeyhole size={12} className="text-primary" /> ISO 27001 Certified System Simulation
        </p>
      </div>
    </footer>
  );
}

function Shell({ children, onChat, onHelp, onSettings, onAccount, taxpayer, progress, dark, setDark, onOpenMore }: {
  children: ReactNode; onChat: () => void; onHelp: () => void; onSettings: () => void;
  onAccount: () => void; taxpayer: Taxpayer; progress: number; dark: boolean; setDark: (v: boolean) => void;
  onOpenMore: () => void;
}) {
  const [menu, setMenu] = useState(false);
  return (
    <div className="app-shell flex flex-col bg-background md:flex-row">
      <Sidebar open={menu} onClose={() => setMenu(false)} progress={progress} />
      <div className="min-w-0 flex-1 pb-16 md:pb-0 flex flex-col min-h-dvh justify-between">
        <div>
          <Header onMenu={() => setMenu(true)} onChat={onChat} onHelp={onHelp} onAccount={onAccount} taxpayer={taxpayer} dark={dark} setDark={setDark} />
          <div className="space-y-16">
            {children}
          </div>
        </div>
        <Footer />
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

// Detailed Indian Tax Calculation for FY 2024-25 (Assessment Year 2025-26)
function calculateDetailedTax(gross: number, deductions: number, regime: 'new' | 'old', ageCategory: 'general' | 'senior' = 'general'): {
  taxableIncome: number;
  taxBeforeCess: number;
  cess: number;
  rebate: number;
  totalTax: number;
} {
  const stdDed = regime === 'new' ? 75000 : 50000;
  const taxableIncome = Math.max(0, gross - stdDed - (regime === 'old' ? deductions : 0));
  
  let tax = 0;
  if (regime === 'new') {
    // FY 2024-25 revised slabs under New Regime (u/s 115BAC)
    // 0 - 3L: Nil
    // 3L - 6L: 5%
    // 6L - 9L: 10%
    // 9L - 12L: 15%
    // 12L - 15L: 20%
    // Above 15L: 30%
    if (taxableIncome > 1500000) {
      tax += (taxableIncome - 1500000) * 0.30 + 300000 * 0.20 + 300000 * 0.15 + 300000 * 0.10 + 300000 * 0.05;
    } else if (taxableIncome > 1200000) {
      tax += (taxableIncome - 1200000) * 0.20 + 300000 * 0.15 + 300000 * 0.10 + 300000 * 0.05;
    } else if (taxableIncome > 900000) {
      tax += (taxableIncome - 900000) * 0.15 + 300000 * 0.10 + 300000 * 0.05;
    } else if (taxableIncome > 600000) {
      tax += (taxableIncome - 600000) * 0.10 + 300000 * 0.05;
    } else if (taxableIncome > 300000) {
      tax += (taxableIncome - 300000) * 0.05;
    }
    
    // Rebate u/s 87A: Taxable income up to ₹7,00,000 receives 100% rebate
    let rebate = 0;
    if (taxableIncome <= 700000) {
      rebate = tax;
    }
    
    const netTax = Math.max(0, tax - rebate);
    const cess = Math.round(netTax * 0.04);
    return { taxableIncome, taxBeforeCess: tax, cess, rebate, totalTax: netTax + cess };
  } else {
    // Old Regime slabs
    let limit1 = 250000;
    if (ageCategory === 'senior') limit1 = 300000;
    
    if (taxableIncome > 1000000) {
      tax += (taxableIncome - 1000000) * 0.30 + 500000 * 0.20 + (500000 - (limit1 - 250000)) * 0.05;
    } else if (taxableIncome > 500000) {
      tax += (taxableIncome - 500000) * 0.20 + (500000 - limit1) * 0.05;
    } else if (taxableIncome > limit1) {
      tax += (taxableIncome - limit1) * 0.05;
    }
    
    // Rebate u/s 87A: up to ₹5,00,000 taxable income gets 100% rebate (max ₹12,500)
    let rebate = 0;
    if (taxableIncome <= 500000) {
      rebate = tax;
    }
    
    const netTax = Math.max(0, tax - rebate);
    const cess = Math.round(netTax * 0.04);
    return { taxableIncome, taxBeforeCess: tax, cess, rebate, totalTax: netTax + cess };
  }
}

type DashboardTab = 'filing' | 'calculator' | 'verify' | 'notices' | 'epay' | 'ao';
type TaxpayerCategory = 'individual' | 'senior' | 'superSenior' | 'business' | 'companyDomestic' | 'companyForeign' | 'firmLlp' | 'aopBoi' | 'trust' | 'localAuthority' | 'nrIndividual' | 'nrHuf';

function Dashboard({ taxpayer, draft, activity, progress, tax, submitted }: { taxpayer: Taxpayer; draft: Draft; activity: Activity[]; progress: number; tax: number; submitted: boolean }) {
  const [, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<DashboardTab>('filing');

  // Persona filters inspired by official portal categories (Individual/HUF etc.)
  const [persona, setPersona] = useState<TaxpayerCategory>('individual');

  // Calculator States
  const [calcIncome, setCalcIncome] = useState('1200000');
  const [calcDeductions, setCalcDeductions] = useState('150000');
  const [calcAge, setCalcAge] = useState<'general' | 'senior'>('general');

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
    }, 1200);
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
    <main className="mx-auto max-w-[1240px] px-5 py-8 md:px-10 md:py-12">
      
      {/* Category/Persona Filter at top (Salaried, Senior Citizen, etc.) */}
       <div className="mb-6 flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
         <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setPersona('individual')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
              persona === 'individual' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'
            }`}
          >
            Salaried / Individual
          </button>
          <button
            onClick={() => setPersona('senior')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
              persona === 'senior' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'
            }`}
          >
            Senior Citizen (60+)
          </button>
           <button onClick={() => setPersona('business')} className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${persona === 'business' ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}>Business / HUF</button>
           <label className="sr-only" htmlFor="taxpayer-category">Taxpayer category</label><select id="taxpayer-category" value={persona} onChange={(e) => setPersona(e.target.value as TaxpayerCategory)} className="rounded-full border bg-card px-3 py-1.5 text-xs font-bold text-foreground"><option value="individual">Salaried / Individual</option><option value="senior">Senior Citizen (60+)</option><option value="superSenior">Super Senior Citizen (80+)</option><option value="business">Business / HUF</option><option value="companyDomestic">Company (Domestic)</option><option value="companyForeign">Company (Foreign)</option><option value="firmLlp">Firm / LLP</option><option value="aopBoi">AOP / BOI</option><option value="trust">Trust</option><option value="localAuthority">Local Authority</option><option value="nrIndividual">Non-Resident Individual</option><option value="nrHuf">Non-Resident HUF</option></select>
        </div>
        <span className="hidden text-xs text-muted-foreground md:inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          e-Filing Servers Active
        </span>
      </div>

      {/* Redesigned options moved at top for easier navigation */}
      <div className="mb-8 flex flex-wrap gap-2 border-b pb-4 overflow-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('filing')}
          className={`flex items-center gap-2 shrink-0 rounded-xl px-4 py-3 text-xs font-bold transition-all ${
            activeTab === 'filing' ? 'bg-primary text-primary-foreground shadow' : 'bg-card text-muted-foreground hover:bg-secondary'
          }`}
          data-testid="tab-filing-desk"
        >
          <FileText size={15} />
          Filing Desk
        </button>
        <button
          onClick={() => setActiveTab('calculator')}
          className={`flex items-center gap-2 shrink-0 rounded-xl px-4 py-3 text-xs font-bold transition-all ${
            activeTab === 'calculator' ? 'bg-primary text-primary-foreground shadow' : 'bg-card text-muted-foreground hover:bg-secondary'
          }`}
          data-testid="tab-tax-calculator"
        >
          <WalletCards size={15} />
          Tax Calculator u/s 115BAC
        </button>
        <button
          onClick={() => setActiveTab('verify')}
          className={`flex items-center gap-2 shrink-0 rounded-xl px-4 py-3 text-xs font-bold transition-all ${
            activeTab === 'verify' ? 'bg-primary text-primary-foreground shadow' : 'bg-card text-muted-foreground hover:bg-secondary'
          }`}
          data-testid="tab-verify-identity"
        >
          <ShieldCheck size={15} />
          Verify PAN & Aadhaar
        </button>
        <button
          onClick={() => setActiveTab('notices')}
          className={`flex items-center gap-2 shrink-0 rounded-xl px-4 py-3 text-xs font-bold transition-all ${
            activeTab === 'notices' ? 'bg-primary text-primary-foreground shadow' : 'bg-card text-muted-foreground hover:bg-secondary'
          }`}
          data-testid="tab-verify-notice"
        >
          <Bell size={15} />
          Authenticate Notice
        </button>
        <button
          onClick={() => setActiveTab('epay')}
          className={`flex items-center gap-2 shrink-0 rounded-xl px-4 py-3 text-xs font-bold transition-all ${
            activeTab === 'epay' ? 'bg-primary text-primary-foreground shadow' : 'bg-card text-muted-foreground hover:bg-secondary'
          }`}
          data-testid="tab-epay-tax"
        >
          <Landmark size={15} />
          e-Pay Tax
        </button>
        <button
          onClick={() => setActiveTab('ao')}
          className={`flex items-center gap-2 shrink-0 rounded-xl px-4 py-3 text-xs font-bold transition-all ${
            activeTab === 'ao' ? 'bg-primary text-primary-foreground shadow' : 'bg-card text-muted-foreground hover:bg-secondary'
          }`}
          data-testid="tab-know-ao"
        >
          <FileSearch size={15} />
          Know Your AO
        </button>
      </div>

      {activeTab === 'filing' && (
        <div className="space-y-12 animate-in fade-in duration-300">
          <div className="rise-in rounded-[1.5rem] border bg-[hsl(var(--secondary)/.55)] p-8 md:p-12">
            <div className="flex flex-col justify-between gap-10 md:flex-row md:items-center">
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-primary">Welcome, {taxpayer.name.split(' ')[0]}</p>
                <h1 className="display-font mt-3 max-w-2xl text-4xl leading-[1.04] md:text-6xl">Your return,<br /><span className="text-primary">without the worry.</span></h1>
                <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
                  {persona === 'senior' || persona === 'superSenior'
                    ? 'Tailored guided options for Senior Citizens. Secure your assessment and deduction limits.'
                    : persona === 'business'
                    ? 'Assigned workspace for Business, Professional and HUF income computations.'
                    : 'A calm, guided path to filing your income tax return for Assessment Year 2025–26.'}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-start rounded-2xl border bg-card p-6 md:w-64 shadow-sm">
                <div className="flex w-full items-center justify-between">
                  <span className="text-xs text-muted-foreground">Draft progress</span>
                  <span className="mono-font text-xs font-bold text-primary" data-testid="value-return-progress">{progress}%</span>
                </div>
                <div className="my-4 h-2 w-full rounded-full bg-muted">
                  <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-xs text-muted-foreground">Last saved {draft.updatedAt}</p>
                <button onClick={() => setLocation('/return')} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground shadow" data-testid="button-continue-return">Continue return <ArrowRight size={16} /></button>
              </div>
            </div>
          </div>
          
          {/* Quick shortcuts linking to newly added pages with increased gap for improved portal navigation */}
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <Link href="/return" className="rounded-2xl border bg-card p-6 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-32 hover:border-primary/30">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent-foreground"><PenLine size={18} /></span>
              <p className="text-xs font-bold mt-4 text-foreground">File ITR Return</p>
            </Link>
            <Link href="/refund" className="rounded-2xl border bg-card p-6 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-32 hover:border-primary/30">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><Clock3 size={18} /></span>
              <p className="text-xs font-bold mt-4 text-foreground">Track Refund Status</p>
            </Link>
            <Link href="/downloads" className="rounded-2xl border bg-card p-6 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-32 hover:border-primary/30">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-primary"><BookOpen size={18} /></span>
              <p className="text-xs font-bold mt-4 text-foreground">Forms & Downloads</p>
            </Link>
            <Link href="/help" className="rounded-2xl border bg-card p-6 hover:-translate-y-0.5 transition-all shadow-sm flex flex-col justify-between h-32 hover:border-primary/30">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><CircleHelp size={18} /></span>
              <p className="text-xs font-bold mt-4 text-foreground">Grievance & Support</p>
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
              <h2 className="display-font mt-5 text-3xl">Know what you're signing.</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">We explain every field in plain language, so your return is something you understand — not just something you submit.</p>
              <button onClick={() => setLocation('/return')} className="mt-5 flex items-center gap-2 text-xs font-bold text-primary" data-testid="button-explore-guided-mode">Explore guided mode <ArrowRight size={15} /></button>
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
                  <h4 className="text-sm font-bold text-primary">New Tax Regime u/s 115BAC</h4>
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary">Default Option</span>
                </div>
                <div className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>Annual Gross Salary:</span><span className="font-semibold text-foreground">{inr(parsedIncome)}</span></div>
                  <div className="flex justify-between"><span>Standard Deduction:</span><span className="font-semibold text-foreground">{inr(75000)}</span></div>
                  <div className="flex justify-between"><span>Allowed Slab Deductions:</span><span className="font-semibold text-foreground">₹0</span></div>
                  <div className="flex justify-between border-t pt-2.5 font-bold text-foreground">
                    <span>Taxable Net Income:</span><span>{inr(calcNewTax.taxableIncome)}</span>
                  </div>
                  <div className="flex justify-between"><span>Calculated Slab Tax:</span><span>{inr(calcNewTax.taxBeforeCess)}</span></div>
                  <div className="flex justify-between"><span>Tax Rebate u/s 87A:</span><span>-{inr(calcNewTax.rebate)}</span></div>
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
                  <h4 className="text-sm font-bold text-muted-foreground">Old Tax Regime</h4>
                  <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold text-muted-foreground">Optional Option</span>
                </div>
                <div className="space-y-2.5 text-xs text-muted-foreground">
                  <div className="flex justify-between"><span>Annual Gross Salary:</span><span className="font-semibold text-foreground">{inr(parsedIncome)}</span></div>
                  <div className="flex justify-between"><span>Standard Deduction:</span><span className="font-semibold text-foreground">{inr(50000)}</span></div>
                  <div className="flex justify-between"><span>Allowed Slab Deductions:</span><span className="font-semibold text-foreground">{inr(parsedDeductions)}</span></div>
                  <div className="flex justify-between border-t pt-2.5 font-bold text-foreground">
                    <span>Taxable Net Income:</span><span>{inr(calcOldTax.taxableIncome)}</span>
                  </div>
                  <div className="flex justify-between"><span>Calculated Slab Tax:</span><span>{inr(calcOldTax.taxBeforeCess)}</span></div>
                  <div className="flex justify-between"><span>Tax Rebate u/s 87A:</span><span>-{inr(calcOldTax.rebate)}</span></div>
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
                    Filing under the <strong>New Tax Regime</strong> will save you approximately <strong>{inr(taxSavings)}</strong>.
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
                    Filing under the <strong>Old Tax Regime</strong> will save you approximately <strong>{inr(Math.abs(taxSavings))}</strong>.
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
                  <p className="font-bold">Official Document Confirmed</p>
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
  const [message, setMessage] = useState<string | null>(null);
  const [waitlisted, setWaitlisted] = useState(() => localStorage.getItem(waitlistKey) === 'joined');
  const joinWaitlist = () => { localStorage.setItem(waitlistKey, 'joined'); setWaitlisted(true); };
  const actions = [
    { title: 'Tax estimate', detail: 'Review the live estimate from your draft.', icon: WalletCards, action: () => setLocation('/preview'), button: 'Open estimate' },
    { title: 'Return verification', detail: 'See the information you would verify on the official portal.', icon: ShieldCheck, action: () => setMessage('In a live filing, e-Verification happens only on the official Income Tax e-Filing portal after submission.'), button: 'Learn about e-Verify' },
    { title: 'Tax calendar', detail: 'Keep important filing dates in one quiet place.', icon: CalendarDays, action: () => setMessage('Prototype reminder: check the official tax calendar for the current assessment year and filing deadline.'), button: 'View reminder' },
    { title: 'Notice checker', detail: 'Learn how to validate a tax notice safely.', icon: FileSearch, action: () => setMessage('Do not act on a notice from an email or message link. Verify it independently on the official portal.'), button: 'Safety guidance' },
  ];
  return <main className="mx-auto max-w-[1100px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="Helpful services" title="The essentials, without the maze." description="Simple shortcuts inspired by public e-Filing services. These prototype tools never make payments, verify returns, or contact the department." /><div className="grid gap-4 sm:grid-cols-2">{actions.map(({ title, detail, icon: Icon, action, button }) => <section key={title} className="rounded-2xl border bg-card p-5"><Icon className="text-primary" size={21} /><h2 className="mt-5 text-base font-bold">{title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{detail}</p><button onClick={action} className="mt-5 text-sm font-bold text-primary">{button} <ArrowRight className="inline" size={15} /></button></section>)}</div><section className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-6"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-primary">Limited prototype access</p><h2 className="display-font mt-1 text-3xl">{waitlisted ? "You're on the waitlist." : "The next test group is full."}</h2><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{waitlisted ? `We saved a local waitlist request for ${taxpayer.email}. This prototype does not send email.` : 'Join the waiting list to test the next intake. Your request is stored only in this browser.'}</p></div>{waitlisted ? <StatusPill>Waitlist request saved</StatusPill> : <button onClick={joinWaitlist} className="shrink-0 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="button-join-waitlist">Join waiting list</button>}</div></section>{message && <div className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/30 p-4" role="dialog" aria-modal="true"><div className="w-full max-w-md rounded-2xl border bg-card p-6 shadow-xl"><div className="flex items-start justify-between gap-4"><ShieldCheck className="shrink-0 text-primary" /><button onClick={() => setMessage(null)} aria-label="Close"><X size={18} /></button></div><p className="mt-4 text-sm leading-6 text-muted-foreground">{message}</p><button onClick={() => setMessage(null)} className="mt-5 w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground">Got it</button></div></div>}</main>;
}

function Field({ label, value, onChange, type = 'text', hint, testId, error }: { label: string; value: string; onChange: (value: string) => void; type?: string; hint?: string; testId: string; error?: string }) {
  return <label className="block"><span className="mb-2 block text-xs font-bold">{label}</span><input type={type} min={type === 'number' ? 0 : undefined} value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} className={`w-full rounded-xl border bg-background px-3.5 py-3 text-xs outline-none transition-shadow focus:ring-2 focus:ring-ring ${error ? 'border-destructive' : ''}`} data-testid={testId} />{error ? <span className="mt-1.5 block text-xs leading-5 text-destructive">{error}</span> : hint && <span className="mt-1.5 block text-xs leading-5 text-muted-foreground">{hint}</span>}</label>;
}

function ReturnPage({ taxpayer, setTaxpayer, income, setIncome, deductions, setDeductions, step, setStep, onSave, onSubmit, mode, setMode }: {
  taxpayer: Taxpayer; setTaxpayer: (x: Taxpayer) => void; income: Income; setIncome: (x: Income) => void;
  deductions: Deductions; setDeductions: (x: Deductions) => void; step: Step; setStep: (x: Step) => void;
  onSave: () => void; onSubmit: () => void; mode: FilingMode; setMode: (v: FilingMode) => void;
}) {
  const [search, setSearch] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const stepIndex = steps.findIndex((item) => item.id === step);
  const tax = Math.max(0, Number(income.salary) + Number(income.interest) + Number(income.houseProperty) - Number(deductions.section80C) - Number(deductions.section80D) - Number(deductions.homeLoan));
  const visibleSteps = useMemo(() => steps.filter((item) => !search || `${item.label} ${item.hint}`.toLowerCase().includes(search.toLowerCase())), [search]);
  const go = (next: number) => { const item = steps[next]; if (!item) return; if (next > stepIndex && step === 'personal') { const nextErrors = validateTaxpayer(taxpayer); setErrors(nextErrors); if (Object.keys(nextErrors).length) return; } setErrors({}); setStep(item.id); onSave(); };
  return <main className="mx-auto max-w-[1240px] px-5 py-8 md:px-10 md:py-11"><PageIntro eyebrow="Income tax return · AY 2025–26" title="Let's take this one step." description={mode === 'guided' ? "We'll ask only what matters, explain why, and save your progress as you go." : "Expert mode gives you the full return form with fewer explanations."}><div className="flex items-center rounded-xl border bg-card p-1"><button onClick={() => setMode('guided')} className={`rounded-lg px-3 py-2 text-xs font-bold ${mode === 'guided' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`} data-testid="button-guided-mode">Guided</button><button onClick={() => setMode('expert')} className={`rounded-lg px-3 py-2 text-xs font-bold ${mode === 'expert' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'}`} data-testid="button-expert-mode">Expert</button></div></PageIntro>
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-2 text-xs text-primary"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10"><Check size={13} /></span><span data-testid="status-autosave">Saved just now</span></div><label className="relative block sm:w-64"><Search className="absolute left-3 top-2.5 text-muted-foreground" size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} className="w-full rounded-lg border bg-card py-2 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-ring" placeholder="Search this return" aria-label="Search this return" data-testid="input-return-search" /></label></div>
    <div className="grid gap-7 lg:grid-cols-[250px_1fr]"><aside className="hidden lg:block"><p className="mb-3 px-2 text-[11px] font-bold uppercase tracking-[.15em] text-muted-foreground">Your return</p><div className="space-y-1">{visibleSteps.map((item) => { const original = steps.findIndex((s) => s.id === item.id); return <button key={item.id} onClick={() => go(original)} className={`relative flex w-full items-start gap-3 rounded-xl p-3 text-left ${step === item.id ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary'}`} data-testid={`button-step-${item.id}`}><span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${original < stepIndex ? 'border-accent bg-accent text-accent-foreground' : step === item.id ? 'border-primary-foreground/50' : 'border-border'}`}>{original < stepIndex ? <Check size={13} /> : original + 1}</span><span><span className="block text-xs font-bold">{item.label}</span><span className={`mt-1 block text-[10px] leading-4 ${step === item.id ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}>{item.hint}</span></span></button>})}</div><div className="mt-8 rounded-xl border bg-secondary/50 p-4"><LockKeyhole size={16} className="text-primary" /><p className="mt-2 text-xs font-bold">Your draft is private</p><p className="mt-1 text-[11px] leading-4 text-muted-foreground">No information leaves this prototype.</p></div></aside>
      <section className="min-w-0"><div className="mb-5 flex gap-1.5 overflow-auto pb-1 lg:hidden">{steps.map((item, index) => <button key={item.id} onClick={() => go(index)} className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-2 text-[11px] font-bold ${step === item.id ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground'}`} data-testid={`button-mobile-step-${item.id}`}><span>{index + 1}</span>{item.label}</button>)}</div><div className="rounded-2xl border bg-card p-5 md:p-8">{step === 'personal' && <Personal taxpayer={taxpayer} setTaxpayer={setTaxpayer} guided={mode === 'guided'} errors={errors} />}{step === 'income' && <Income income={income} setIncome={setIncome} guided={mode === 'guided'} />}{step === 'deductions' && <Deduction deductions={deductions} setDeductions={setDeductions} guided={mode === 'guided'} />}{step === 'computation' && <Computation tax={tax} income={income} deductions={deductions} />} {step === 'preview' && <Preview taxpayer={taxpayer} income={income} deductions={deductions} tax={tax} onEdit={(s) => setStep(s)} />} {step === 'submit' && <Submit onSubmit={onSubmit} />}</div><div className="mt-5 flex items-center justify-between gap-3"><button onClick={() => go(stepIndex - 1)} disabled={stepIndex === 0} className="flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold disabled:invisible" data-testid="button-return-back"><ArrowLeft size={16} /> Back</button>{stepIndex < steps.length - 1 ? <button onClick={() => go(stepIndex + 1)} className="flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="button-return-next">Save & continue <ArrowRight size={16} /></button> : null}</div></section></div>
  </main>;
}

function Personal({ taxpayer, setTaxpayer, guided, errors }: { taxpayer: Taxpayer; setTaxpayer: (x: Taxpayer) => void; guided: boolean; errors: FormErrors }) {
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Step 1 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">First, let's confirm it's you.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{guided ? 'These details help us identify your return. They are usually already on your PAN record.' : 'Enter the identifying details for this return.'}</p><div className="mt-8 grid gap-5 md:grid-cols-2"><Field label="Full name" value={taxpayer.name} onChange={(name) => setTaxpayer({ ...taxpayer, name })} error={errors.name} hint="As it appears on your PAN." testId="input-taxpayer-name" /><Field label="PAN" value={taxpayer.pan} onChange={(pan) => setTaxpayer({ ...taxpayer, pan: pan.toUpperCase() })} error={errors.pan} testId="input-taxpayer-pan" /><Field label="Email address" value={taxpayer.email} onChange={(email) => setTaxpayer({ ...taxpayer, email })} error={errors.email} type="email" testId="input-taxpayer-email" /><Field label="Current address" value={taxpayer.address} onChange={(address) => setTaxpayer({ ...taxpayer, address })} error={errors.address} testId="input-taxpayer-address" /></div><div className="mt-7 flex gap-3 rounded-xl bg-secondary/70 p-4 text-xs leading-5 text-muted-foreground"><ShieldCheck size={17} className="mt-0.5 shrink-0 text-primary" /><span>Your PAN is used only to prepare this prototype return. We never ask for your password or OTP here.</span></div></div>;
}

function Income({ income, setIncome, guided }: { income: Income; setIncome: (x: Income) => void; guided: boolean }) {
  const [form16Added, setForm16Added] = useState(false);
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Step 2 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Where did your income come from?</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{guided ? 'Use your Form 16 or payslips for salary. Add other income if it applies to you.' : 'Report income under each relevant head in INR.'}</p><div className="mt-8 grid gap-5 md:grid-cols-2"><Field label="Salary income" value={income.salary} onChange={(salary) => setIncome({ ...income, salary })} type="number" hint="Total gross salary for the year." testId="input-income-salary" /><Field label="Interest income" value={income.interest} onChange={(interest) => setIncome({ ...income, interest })} type="number" hint="Savings account, fixed deposits and other interest." testId="input-income-interest" /><Field label="Income from house property" value={income.houseProperty} onChange={(houseProperty) => setIncome({ ...income, houseProperty })} type="number" hint="Enter 0 if this does not apply." testId="input-income-house-property" /></div><div className="mt-8 rounded-xl border border-dashed p-4"><div className="flex items-center gap-3"><CreditCard size={18} className="text-primary" /><div><p className="text-sm font-bold">Have a Form 16?</p><p className="text-xs text-muted-foreground">{form16Added ? 'Values marked for review in your draft.' : 'You can add its values manually in this prototype.'}</p></div><button onClick={() => setForm16Added(true)} className="ml-auto rounded-lg border px-3 py-2 text-xs font-bold" data-testid="button-add-form16">{form16Added ? 'Added' : 'Add values'}</button></div></div></div>;
}

function Deduction({ deductions, setDeductions, guided }: { deductions: Deductions; setDeductions: (x: Deductions) => void; guided: boolean }) {
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Step 3 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Now, find what you can claim.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">{guided ? 'Deductions can lower your taxable income. Add what you invested or paid during the year.' : 'Enter eligible deductions against the relevant sections.'}</p><div className="mt-8 space-y-4"><div className="grid gap-4 md:grid-cols-[1fr_180px] md:items-end"><Field label="Section 80C · investments" value={deductions.section80C} onChange={(section80C) => setDeductions({ ...deductions, section80C })} type="number" hint="PF, PPF, ELSS, life insurance and tuition fees." testId="input-deduction-80c" /><p className="hidden text-right text-xs text-muted-foreground md:block">Up to ₹1,50,000</p></div><Field label="Section 80D · health insurance" value={deductions.section80D} onChange={(section80D) => setDeductions({ ...deductions, section80D })} type="number" hint="Premium paid for yourself, family or parents." testId="input-deduction-80d" /><Field label="Home loan interest" value={deductions.homeLoan} onChange={(homeLoan) => setDeductions({ ...deductions, homeLoan })} type="number" hint="Interest paid on a home loan during the year." testId="input-deduction-home-loan" /></div></div>;
}

function Computation({ tax, income, deductions }: { tax: number; income: Income; deductions: Deductions }) {
  const gross = Number(income.salary) + Number(income.interest) + Number(income.houseProperty);
  const totalDed = Number(deductions.section80C) + Number(deductions.section80D) + Number(deductions.homeLoan);
  const newTax = calculateDetailedTax(gross, totalDed, 'new');
  const oldTax = calculateDetailedTax(gross, totalDed, 'old');
  const bestTax = Math.min(newTax.totalTax, oldTax.totalTax);
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Step 4 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Here's the picture so far.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">This is an estimate based on the numbers you've entered. You can still go back and change anything.</p><div className="mt-8 grid gap-4 md:grid-cols-2"><div className="rounded-2xl bg-primary p-6 text-primary-foreground"><p className="text-xs font-bold uppercase tracking-[.12em] text-primary-foreground/70">Estimated taxable income</p><p className="display-font mt-4 text-4xl" data-testid="value-taxable-income">{inr(newTax.taxableIncome)}</p><p className="mt-3 text-xs leading-5 text-primary-foreground/70">Under New Regime u/s 115BAC (default)</p></div><div className="rounded-2xl bg-accent/15 p-6"><p className="text-xs font-bold uppercase tracking-[.12em] text-muted-foreground">Best-case tax payable</p><p className="display-font mt-4 text-4xl text-[hsl(27_69%_35%)] dark:text-accent" data-testid="value-tax-payable">{inr(bestTax)}</p><p className="mt-3 text-xs leading-5 text-muted-foreground">Lowest of Old / New regime after rebate & cess</p></div></div><div className="mt-4 rounded-xl border bg-secondary/40 p-4 text-xs text-muted-foreground space-y-1"><div className="flex justify-between"><span>New Regime tax payable:</span><span className="font-semibold text-foreground">{inr(newTax.totalTax)}</span></div><div className="flex justify-between"><span>Old Regime tax payable:</span><span className="font-semibold text-foreground">{inr(oldTax.totalTax)}</span></div></div><div className="mt-5 flex gap-3 rounded-xl border p-4 text-xs leading-5 text-muted-foreground"><CircleHelp size={17} className="shrink-0 text-primary" /><span>This estimate is for understanding your return, not a tax notice. The final calculation may vary after verification.</span></div></div>;
}

function Preview({ taxpayer, income, deductions, tax, onEdit }: { taxpayer: Taxpayer; income: Income; deductions: Deductions; tax: number; onEdit: (step: Step) => void }) {
  const row = (label: string, value: string, target: Step) => <div className="flex items-center justify-between gap-4 border-b py-3 last:border-0"><div><p className="text-sm font-semibold">{label}</p><p className="mt-0.5 text-xs text-muted-foreground">{value}</p></div><button onClick={() => onEdit(target)} className="text-xs font-bold text-primary" data-testid={`button-edit-${target}`}>Edit</button></div>;
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Step 5 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">A final, quiet check.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Read through your return once. Nothing is submitted until you say so.</p><div className="mt-7 divide-y rounded-xl border px-4">{row('Personal information', `${taxpayer.name} · PAN ${taxpayer.pan}`, 'personal')}{row('Income reported', inr(Number(income.salary) + Number(income.interest) + Number(income.houseProperty)), 'income')}{row('Deductions claimed', inr(Number(deductions.section80C) + Number(deductions.section80D) + Number(deductions.homeLoan)), 'deductions')}</div><div className="mt-5 flex items-center justify-between rounded-xl bg-secondary p-5"><span className="text-sm font-bold">Estimated tax payable</span><span className="display-font text-3xl text-primary" data-testid="preview-tax-value">{inr(Math.round(tax * .12))}</span></div></div>;
}

function Submit({ onSubmit }: { onSubmit: () => void }) {
  const [done, setDone] = useState(false);
  if (done) return <div className="py-8 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground"><CheckCircle2 size={27} /></span><p className="mt-5 text-xs font-bold uppercase tracking-[.15em] text-primary">Return submitted</p><h2 className="display-font mt-2 text-4xl">One final step.</h2><p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground">Your prototype return has been submitted. Please e-Verify within 30 days.</p><Link href="/verify" className="mt-7 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="link-e-verify-return">e-Verify return <ArrowRight size={16} /></Link></div>;
  return <div><p className="text-xs font-bold uppercase tracking-[.15em] text-primary">Step 6 of 6</p><h2 className="display-font mt-2 text-3xl md:text-4xl">Ready when you are.</h2><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">You have reviewed your return. Choose submit to place it in the secure filing queue.</p><div className="mt-8 rounded-2xl border bg-secondary/50 p-5"><div className="flex gap-3"><ShieldCheck className="shrink-0 text-primary" size={20} /><div><p className="text-sm font-bold">Before submitting</p><ul className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground"><li className="flex gap-2"><Check size={14} className="mt-0.5 text-primary" />Your name and PAN match your draft</li><li className="flex gap-2"><Check size={14} className="mt-0.5 text-primary" />Income and deductions have been reviewed</li><li className="flex gap-2"><Check size={14} className="mt-0.5 text-primary" />You understand the estimated tax shown</li></ul></div></div></div><button onClick={() => { onSubmit(); setDone(true); }} className="mt-7 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-bold text-accent-foreground" data-testid="button-confirm-submit">Submit return <ArrowRight size={16} /></button></div>;
}

function EVerifyPage() {
  const [verified, setVerified] = useState(false);
  const [method, setMethod] = useState<'aadhaar' | 'evc' | null>(null);
  return <main className="mx-auto max-w-[780px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="e-Verify return" title={verified ? 'Return successfully e-Verified.' : 'Verify your submitted return.'} description={verified ? 'This is a local prototype confirmation. Your ITR-V download is a sample only.' : 'Your return has been submitted. Please e-Verify within 30 days.'} />{verified ? <section className="rounded-2xl border bg-card p-7 text-center"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground"><CheckCircle2 size={28} /></span><p className="mt-5 text-sm font-bold">Verification completed with {method === 'aadhaar' ? 'Aadhaar OTP' : 'EVC'}.</p><button onClick={() => window.print()} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="button-download-itr-v"><FileCheck2 size={17} />Download ITR-V</button></section> : <section className="rounded-2xl border bg-card p-6 md:p-8"><div className="flex gap-3 rounded-xl bg-secondary/60 p-4 text-sm leading-6 text-muted-foreground"><ShieldCheck className="shrink-0 text-primary" size={19} /><span>For testing only: selecting either method completes a mock verification. Never enter a real Aadhaar OTP here.</span></div><div className="mt-6 grid gap-4 sm:grid-cols-2"><button onClick={() => { setMethod('aadhaar'); setVerified(true); }} className="rounded-2xl border p-5 text-left hover:bg-secondary" data-testid="button-verify-aadhaar"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck size={18} /></span><p className="mt-4 font-bold">Verify with Aadhaar OTP</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Mock Aadhaar-based verification.</p></button><button onClick={() => { setMethod('evc'); setVerified(true); }} className="rounded-2xl border p-5 text-left hover:bg-secondary" data-testid="button-verify-evc"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent-foreground"><Check size={18} /></span><p className="mt-4 font-bold">Verify with EVC</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Mock Electronic Verification Code flow.</p></button></div></section>}</main>;
}

function QueuePage({ submitted }: { submitted: boolean }) {
  const [, setLocation] = useLocation();
  return <main className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="My submissions" title="The calm after submit." description="Your return moves through a short verification queue. You can leave this page — we'll keep the draft on this device." /><div className="rounded-2xl border bg-card p-6 md:p-10"><div className="flex flex-col gap-8 md:flex-row md:items-center"><div className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full border-[9px] border-accent/25"><div className="absolute inset-0 animate-[spin_8s_linear_infinite] rounded-full border-[9px] border-transparent border-t-accent" /><Clock3 size={31} className="text-primary pulse-soft" /></div><div><StatusPill tone={submitted ? 'green' : 'amber'}>{submitted ? 'Submitted for review' : 'Waiting for your submission'}</StatusPill><h2 className="display-font mt-3 text-3xl">{submitted ? 'Your return is in the queue.' : 'Your filing queue is quiet.'}</h2><p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">{submitted ? 'Your local prototype submission has been recorded. Complete the mock e-Verify step within 30 days.' : "Finish your review when you're ready. Your prepared return will appear here after you submit."}</p></div></div><div className="mt-9 grid gap-3 border-t pt-6 sm:grid-cols-3"><div><p className="text-xs text-muted-foreground">Reference</p><p className="mono-font mt-1 text-sm font-bold">NVR-25-0418</p></div><div><p className="text-xs text-muted-foreground">Return type</p><p className="mt-1 text-sm font-bold">ITR-1 · Individual</p></div><div><p className="text-xs text-muted-foreground">Status</p><p className="mt-1 text-sm font-bold">{submitted ? 'Recorded locally' : 'Not submitted'}</p></div></div></div><div className="mt-5 flex flex-wrap gap-3"><button onClick={() => setLocation('/preview')} className="flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground" data-testid="button-open-summary"><FileCheck2 size={16} />Open return summary</button>{submitted && <Link href="/verify" className="flex items-center justify-center gap-2 rounded-xl border px-5 py-3 text-sm font-bold" data-testid="link-queue-e-verify"><ShieldCheck size={16} />e-Verify return</Link>}</div></main>;
}

function SummaryPage({ taxpayer, income, deductions }: { taxpayer: Taxpayer; income: Income; deductions: Deductions }) {
  const totalIncome = Number(income.salary) + Number(income.interest) + Number(income.houseProperty);
  const totalDeduction = Number(deductions.section80C) + Number(deductions.section80D) + Number(deductions.homeLoan);
  const newTaxResult = calculateDetailedTax(totalIncome, totalDeduction, 'new');
  const oldTaxResult = calculateDetailedTax(totalIncome, totalDeduction, 'old');
  const bestTax = Math.min(newTaxResult.totalTax, oldTaxResult.totalTax);
  return <main className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="Return summary · AY 2025–26" title="Everything in one view." description="A readable summary of the information in your local draft. Edit from the return workflow if something needs changing." /><div className="grid gap-5 md:grid-cols-[1fr_280px]"><section className="rounded-2xl border bg-card p-5 md:p-7"><div className="flex items-center justify-between border-b pb-5"><div><p className="text-xs text-muted-foreground">Taxpayer</p><p className="mt-1 text-lg font-bold" data-testid="text-summary-taxpayer">{taxpayer.name}</p></div><StatusPill>Draft ready</StatusPill></div><div className="divide-y">{[['PAN', taxpayer.pan], ['Email', taxpayer.email], ['Address', taxpayer.address], ['Income reported', inr(totalIncome)], ['Deductions', inr(totalDeduction)], ['New Regime tax', inr(newTaxResult.totalTax)], ['Old Regime tax', inr(oldTaxResult.totalTax)]].map(([label, value]) => <div className="flex flex-col gap-1 py-4 sm:flex-row sm:justify-between" key={label}><span className="text-xs text-muted-foreground">{label}</span><span className="max-w-sm text-sm font-semibold sm:text-right">{value}</span></div>)}</div></section><aside className="h-fit rounded-2xl bg-primary p-6 text-primary-foreground"><p className="text-xs font-bold uppercase tracking-[.12em] text-primary-foreground/70">Best-case estimate</p><p className="display-font mt-3 text-4xl" data-testid="text-summary-estimate">{inr(bestTax)}</p><p className="mt-2 text-xs leading-5 text-primary-foreground/70">Lowest of Old / New regime · before TDS credits</p><Link href="/return" className="mt-7 flex items-center justify-center gap-2 rounded-xl bg-primary-foreground py-3 text-xs font-bold text-primary" data-testid="link-edit-return">Edit return <PenLine size={14} /></Link></aside></div><div className="mt-5 flex gap-3 rounded-xl border bg-secondary/50 p-4 text-xs leading-5 text-muted-foreground"><Bell size={17} className="shrink-0 text-primary" /><span>Prototype note: this is an independent concept for exploring a simpler filing experience. It is not connected to the Government of India or the official income tax portal.</span></div></main>;
}

function SettingsPage({ dark, setDark, contrast, setContrast, largeText, setLargeText, mode, setMode }: {
  dark: boolean; setDark: (x: boolean) => void; contrast: boolean; setContrast: (x: boolean) => void;
  largeText: boolean; setLargeText: (x: boolean) => void; mode: FilingMode; setMode: (v: FilingMode) => void;
}) {
  const toggle = (label: string, checked: boolean, onChange: () => void, testId: string) => <div className="flex items-center justify-between gap-4 border-b py-4 last:border-0"><div><p className="text-sm font-bold">{label}</p><p className="mt-1 text-xs text-muted-foreground">{label === 'Larger text' ? 'Increase reading size across the prototype.' : label === 'High contrast' ? 'Make borders and supporting text easier to see.' : 'Use a deeper, low-light colour palette.'}</p></div><button role="switch" aria-checked={checked} onClick={onChange} className={`relative h-7 w-12 rounded-full transition-colors ${checked ? 'bg-primary' : 'bg-muted'}`} data-testid={testId}><span className={`absolute top-1 h-5 w-5 rounded-full bg-card transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} /></button></div>;
  return <main className="mx-auto max-w-[850px] px-5 py-8 md:px-10 md:py-12"><PageIntro eyebrow="Preferences" title="Make this prototype yours." description="Small changes to make filing easier on your eyes, your device and your pace." /><div className="rounded-2xl border bg-card p-5 md:p-7"><h2 className="text-sm font-bold">Reading & display</h2>{toggle('Dark mode', dark, () => setDark(!dark), 'switch-dark-mode')}{toggle('High contrast', contrast, () => setContrast(!contrast), 'switch-high-contrast')}{toggle('Larger text', largeText, () => setLargeText(!largeText), 'switch-large-text')}</div><div className="mt-5 rounded-2xl border bg-card p-5 md:p-7"><h2 className="text-sm font-bold">Filing style</h2><p className="mt-1 text-xs text-muted-foreground">Choose how much guidance you'd like while answering.</p><div className="mt-4 grid gap-3 sm:grid-cols-2"><button onClick={() => setMode('guided')} className={`rounded-xl border p-4 text-left ${mode === 'guided' ? 'border-primary bg-primary/5' : ''}`} data-testid="button-settings-guided"><div className="flex items-center justify-between"><Sparkles size={18} className="text-primary" />{mode === 'guided' && <CheckCircle2 size={17} className="text-primary" />}</div><p className="mt-4 text-sm font-bold">Guided mode</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Plain-language explanations at each step.</p></button><button onClick={() => setMode('expert')} className={`rounded-xl border p-4 text-left ${mode === 'expert' ? 'border-primary bg-primary/5' : ''}`} data-testid="button-settings-expert"><div className="flex items-center justify-between"><Zap size={18} className="text-accent-foreground" />{mode === 'expert' && <CheckCircle2 size={17} className="text-primary" />}</div><p className="mt-4 text-sm font-bold">Expert mode</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Fewer explanations, faster data entry.</p></button></div></div></main>;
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
      <PageIntro eyebrow="Offline Utilities" title="ITR Forms & Excel Schemas" description="Download offline utility tools and XML/JSON schemas for preparation of returns without active internet access." />
      
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border bg-card p-6">
          <h3 className="display-font text-2xl mb-4">Official Return Forms</h3>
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
                  Download Schema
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
            <button onClick={() => alert('Downloading Java utility package')} className="flex-1 rounded-xl bg-primary py-3 text-xs font-bold text-primary-foreground">Download Utility (macOS/Win)</button>
          </div>
        </div>
      </div>
    </main>
  );
}

// ─── Grievances & Help Page ──────────────────────────────────────────────────
function HelpPage() {
  const [dept, setDept] = useState('refund');
  const [details, setDetails] = useState('');
  const [grievances, setGrievances] = useState<{ id: string; dept: string; date: string; status: string }[]>([]);
  const [loading, setLoading] = useState(false);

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
    <main className="mx-auto max-w-[900px] px-5 py-8 md:px-10 md:py-12">
      <PageIntro eyebrow="Help Desk & Support" title="Grievance Redressal Center" description="Submit feedback, register processing issues, or contact designated e-Filing officers." />
      <section className="mb-6 rounded-2xl border bg-secondary/40 p-5"><p className="text-xs font-bold uppercase tracking-[.14em] text-primary">Easy navigation</p><h2 className="mt-2 text-sm font-bold">How to file in 5 steps</h2><ol className="mt-3 grid gap-2 text-xs leading-5 text-muted-foreground sm:grid-cols-5">{['Register or log in', 'Confirm personal details', 'Add income and deductions', 'Review the estimate', 'Submit and e-Verify'].map((step, index) => <li key={step} className="rounded-xl bg-card p-3"><span className="font-bold text-primary">{index + 1}.</span> {step}</li>)}</ol></section>

      <div className="grid gap-6 md:grid-cols-[1.2fr_.8fr]">
        <div className="rounded-2xl border bg-card p-6">
          <h3 className="display-font text-2xl mb-4">Submit a Grievance</h3>
          <form onSubmit={handleSubmitGrievance} className="space-y-4">
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-muted-foreground">Department / Issue Category</span>
              <select
                value={dept}
                onChange={(e) => setDept(e.target.value)}
                className="w-full rounded-xl border bg-background px-3.5 py-3 text-xs focus:ring-2 focus:ring-ring"
              >
                <option value="refund">Refund Status Delay</option>
                <option value="itr">ITR Processing Discrepancies</option>
                <option value="aadhaar">Aadhaar PAN Linking Failures</option>
                <option value="pan">Verify PAN Database Error</option>
              </select>
            </label>

            <label className="block">
              <span className="mb-2 block text-xs font-bold text-muted-foreground">Detailed Description</span>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe your issue with dates and transaction IDs..."
                rows={4}
                className="w-full rounded-xl border bg-background px-3.5 py-3 text-xs outline-none focus:ring-2 focus:ring-ring"
              />
            </label>

            <button type="submit" disabled={loading || !details} className="rounded-xl bg-primary px-5 py-3 text-xs font-bold text-primary-foreground disabled:opacity-50">
              {loading ? 'Submitting ticket...' : 'Register Ticket'}
            </button>
          </form>

          {grievances.length > 0 && (
            <div className="mt-8 border-t pt-6 space-y-4">
              <h4 className="font-bold text-xs text-primary">Your Active Tickets</h4>
              <div className="space-y-3">
                {grievances.map((g) => (
                  <div key={g.id} className="rounded-xl border bg-secondary/30 p-4 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-foreground">{g.id} · {g.dept}</p>
                      <p className="text-[10px] text-muted-foreground mt-0.5">Filed on {g.date}</p>
                    </div>
                    <span className="rounded-full bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 text-[9px] font-bold text-amber-600 dark:text-amber-400">{g.status}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border bg-card p-6">
            <h3 className="display-font text-2xl mb-4">Official Help Desk</h3>
            <p className="text-xs text-muted-foreground leading-relaxed mb-4">
              Reach out directly to official national e-filing support divisions for emergency status resolutions.
            </p>
            <div className="space-y-3 text-xs">
              <div className="border-b pb-2">
                <p className="font-bold text-primary">General Tax Inquiries</p>
                <p className="text-muted-foreground mt-0.5">📞 1800 180 1961 (Toll Free)</p>
              </div>
              <div className="border-b pb-2">
                <p className="font-bold text-primary">e-Filing / Portal Tech Support</p>
                <p className="text-muted-foreground mt-0.5">📞 1800 103 0025 (Toll Free)</p>
              </div>
              <div>
                <p className="font-bold text-primary">AO Jurisdiction Helpline</p>
                <p className="text-muted-foreground mt-0.5">📧 ao.helpline@incometax.gov.in</p>
              </div>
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
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg rounded-2xl border bg-card p-6 md:p-8 shadow-2xl animate-in zoom-in-95 duration-200">
        <div className="flex items-start gap-4 text-amber-600 dark:text-amber-400">
          <AlertTriangle size={36} className="shrink-0" />
          <div>
            <h3 className="text-lg font-bold text-foreground">{title}</h3>
            <p className="text-xs text-muted-foreground mt-1">Official safety guidelines and OTP notice</p>
          </div>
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
function LoginPage({ onLogin, dark, setDark }: { onLogin: (taxpayer: Taxpayer) => void; dark: boolean; setDark: (v: boolean) => void }) {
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

  const fill = () => setForm({ name: 'Aarav Menon', email: 'aarav.menon@example.com', pan: 'BCTPM4821K', mobile: '9876543210', password: 'prototype', otp: '123456' });

  const validate = () => {
    const next: Record<string, string> = {};
    if (mode === 'register' && form.name.trim().length < 2) next.name = 'Enter your full name.';
    if (mode === 'register' && !/^\S+@\S+\.\S+$/.test(form.email)) next.email = 'Enter a valid email.';
    if (mode === 'register' && !/^[0-9]{10}$/.test(form.mobile)) next.mobile = 'Enter a 10-digit mobile number.';
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(form.pan.toUpperCase())) next.pan = 'Enter a valid PAN (e.g. ABCDE1234F).';
    if (useOtp ? !/^[0-9]{6}$/.test(form.otp) : form.password.length < 4) next.credential = useOtp ? 'Use the 6-digit prototype OTP.' : 'Password must have at least 4 characters.';
    return next;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length === 0) {
      const saved = localStorage.getItem(userKey);
      const existing = saved ? JSON.parse(saved) as PrototypeUser : null;
      if (mode === 'login' && existing && (existing.pan !== form.pan.toUpperCase() || (!useOtp && existing.password !== form.password))) { setErrors({ credential: 'PAN or password does not match this browser profile.' }); return; }
      const user: PrototypeUser = mode === 'register' ? { name: form.name, pan: form.pan.toUpperCase(), email: form.email, mobile: form.mobile, password: form.password, address: '' } : existing || { name: 'Prototype user', pan: form.pan.toUpperCase(), email: '', mobile: '', password: form.password, address: '' };
      
      // Save pending user and trigger safety popup
      setPendingUser(user);
      setWarningTitle(mode === 'register' ? "Registration Security Advisory" : "Login Security verification");
      setWarningOpen(true);
    }
  };

  const handleDismissWarning = () => {
    setWarningOpen(false);
    if (pendingUser) {
      if (mode === 'register') localStorage.setItem(userKey, JSON.stringify(pendingUser));
      onLogin({ name: pendingUser.name, pan: pendingUser.pan, email: pendingUser.email || 'prototype@example.com', address: pendingUser.address || 'Address to be added in your profile' });
      setPendingUser(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row relative">
      {/* Light/Dark Toggle pill fixed cleanly to the corner */}
      <div className="fixed right-6 top-6 z-50">
        <button
          onClick={() => setDark(!dark)}
          className={`flex h-8 w-[56px] items-center rounded-full border p-1 transition-all shadow-sm ${dark ? 'border-primary/40 bg-primary/15' : 'border-border bg-secondary'}`}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          data-testid="button-login-toggle-theme"
        >
          <span className={`flex h-6 w-6 items-center justify-center rounded-full shadow-sm transition-all ${dark ? 'translate-x-[24px] bg-primary text-primary-foreground' : 'translate-x-0 bg-card text-foreground'}`}>
            {dark ? <Moon size={12} /> : <Sun size={12} />}
          </span>
        </button>
      </div>

      <div className="relative hidden flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground md:flex md:w-[45%] lg:w-[42%]">
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(ellipse at 15% 10%, hsl(var(--primary-foreground)/.09) 0%, transparent 55%), radial-gradient(ellipse at 85% 90%, hsl(var(--accent)/.18) 0%, transparent 55%)' }} />
        <div className="pointer-events-none absolute inset-0 opacity-[.06]" style={{ backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)', backgroundSize: '28px 28px' }} />
        <div className="relative flex items-center gap-3">
          <IconMark light />
          <span className="text-sm font-bold tracking-tight text-primary-foreground/90">India Income Tax</span>
        </div>
        <div className="relative">
          <p className="text-xs font-bold uppercase tracking-[.18em] text-primary-foreground/50">Assessment Year 2025–26</p>
          <h1 className="display-font mt-4 text-5xl leading-[1.07] lg:text-6xl">
            Your return,<br />
            <span className="text-primary-foreground/65">without<br />the worry.</span>
          </h1>
          <p className="mt-5 max-w-sm text-sm leading-7 text-primary-foreground/55">
            A calm, guided path to filing your income tax return. Plain language at every step — your draft stays safe on this device.
          </p>
          <div className="mt-9 space-y-4">
            {([
              ['Guided step-by-step flow', 'One section at a time, nothing overwhelming.'],
              ['Auto-saved to your browser', 'Your draft stays private on this device.'],
              ['Estimate before you submit', 'See your tax picture before committing.'],
            ] as const).map(([title, desc]) => (
              <div key={title} className="flex gap-3">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-foreground/20">
                  <Check size={11} />
                </span>
                <div>
                  <p className="text-xs font-bold text-primary-foreground/85">{title}</p>
                  <p className="text-[11px] leading-5 text-primary-foreground/50">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative text-[11px] text-primary-foreground/35">
          Prototype · Independent · Not affiliated with the Government of India
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 md:overflow-auto md:px-12 bg-secondary/20 dark:bg-background">
        <div className="mb-8 flex items-center gap-3 md:hidden">
          <IconMark />
          <span className="text-sm font-bold">India Income Tax <span className="font-normal text-muted-foreground">e-Filing</span></span>
        </div>
        
        <div className="w-full max-w-[480px] rounded-2xl border bg-card p-6 md:p-8 shadow-lg">
          <div className="flex rounded-xl border bg-secondary/40 p-1 mb-6">
            <button
              onClick={() => { setMode('login'); setErrors({}); }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition-all ${mode === 'login' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              Login
            </button>
            <button
              onClick={() => { setMode('register'); setErrors({}); }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition-all ${mode === 'register' ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
            >
              Register
            </button>
          </div>

          <p className="text-xs font-bold uppercase tracking-[.17em] text-primary">{mode === 'login' ? 'Sign in to e-Filing portal' : 'Create local prototype profile'}</p>
          <h2 className="display-font mt-2 text-3xl leading-tight">{mode === 'login' ? 'Welcome back.' : 'Start your return.'}</h2>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            {mode === 'login' ? 'Sign in with the profile saved in this browser.' : 'Your profile is stored only in this browser for prototype testing.'}
          </p>

          <button
            type="button"
            onClick={fill}
            className="mt-5 w-full rounded-xl border border-dashed bg-secondary/50 py-3 text-xs font-bold text-primary transition-colors hover:bg-secondary"
            data-testid="button-use-demo-data"
          >
            ✦ Use demo data — Aarav Menon
          </button>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
            {mode === 'register' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold">Full name</span>
                  <input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="As printed on PAN card"
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.name ? 'border-destructive' : ''}`}
                    data-testid="input-login-name"
                  />
                  {errors.name && <span className="mt-1 block text-[10px] text-destructive">{errors.name}</span>}
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">PAN</span>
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
                    placeholder="you@example.com"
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
                    placeholder="Enter local password"
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.credential ? 'border-destructive' : ''}`}
                    data-testid="input-login-password"
                  />
                  {errors.credential && <span className="mt-1 block text-[10px] text-destructive">{errors.credential}</span>}
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold">PAN</span>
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
                  <span className="mb-1.5 block text-xs font-semibold">{useOtp ? 'Prototype OTP' : 'Password'}</span>
                  <input
                    type={useOtp ? 'text' : 'password'}
                    inputMode={useOtp ? 'numeric' : undefined}
                    value={useOtp ? form.otp : form.password}
                    onChange={(e) => setForm({ ...form, [useOtp ? 'otp' : 'password']: e.target.value })}
                    placeholder={useOtp ? '123456' : 'Enter local password'}
                    className={`w-full rounded-xl border bg-background px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-ring ${errors.credential ? 'border-destructive' : ''}`}
                    data-testid="input-login-password"
                  />
                  {errors.credential && <span className="mt-1 block text-[10px] text-destructive">{errors.credential}</span>}
                </label>
                <button
                  type="button"
                  onClick={() => setUseOtp(!useOtp)}
                  className="text-xs font-bold text-primary hover:underline block"
                >
                  {useOtp ? 'Use password instead' : 'Use OTP instead (prototype)'}
                </button>
              </div>
            )}

            <button
              type="submit"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-xs font-bold text-primary-foreground transition-opacity hover:opacity-90 active:scale-[.99]"
              data-testid="button-login-submit"
            >
              {mode === 'login' ? 'Login to dashboard' : 'Create account & continue'} <ArrowRight size={16} />
            </button>
          </form>

          <div className="mt-6 flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/8 p-4 text-[11px] leading-relaxed text-muted-foreground">
            <AlertTriangle size={15} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>
              Never enter your real PAN password, bank PIN, or OTP on this or any unofficial site.
              This prototype stores nothing on a server — all data remains local.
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
  const [activity] = useState<Activity[]>([{ label: 'Return draft created', time: 'Today, 10:42 AM', status: 'Saved' }, { label: 'Personal information added', time: 'Today, 10:44 AM', status: 'Ready' }, { label: 'Income details waiting for review', time: 'Today, 10:45 AM', status: 'In review' }]);
  
  // Mobile extra tools menu state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    document.body.classList.toggle('high-contrast', contrast);
    document.body.classList.toggle('large-text', largeText);
  }, [dark, contrast, largeText]);

  useEffect(() => { try { localStorage.setItem(preferencesKey, JSON.stringify({ dark, contrast, largeText } satisfies Preferences)); } catch { /* session-only */ } }, [dark, contrast, largeText]);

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
      if (e.key === 'Escape') { setHelp(false); setChat(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const progress = returnProgress(taxpayer, income, deductions, submitted);
  const tax = Math.max(0, Number(income.salary) + Number(income.interest) + Number(income.houseProperty) - Number(deductions.section80C) - Number(deductions.section80D) - Number(deductions.homeLoan));
  const save = () => setDraft({ name: `${taxpayer.name.split(' ')[0]}\u2019s return`, currentStep: step, updatedAt: 'just now' });

  if (!loggedIn) {
    return <LoginPage onLogin={(t) => { setTaxpayer(t); setLoggedIn(true); }} dark={dark} setDark={setDark} />;
  }

  const shell = (children: ReactNode) => (
    <Shell
      onChat={() => setChat(true)}
      onHelp={() => setHelp(true)}
      onSettings={() => setLocation('/settings')}
      onAccount={() => setAccount(true)}
      taxpayer={taxpayer}
      progress={progress}
      dark={dark}
      setDark={setDark}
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
    location === '/verify' ? <EVerifyPage /> :
    location === '/queue' ? <QueuePage submitted={submitted} /> :
    location === '/preview' ? <SummaryPage taxpayer={taxpayer} income={income} deductions={deductions} /> :
    location === '/settings' ? <SettingsPage dark={dark} setDark={setDark} contrast={contrast} setContrast={setContrast} largeText={largeText} setLargeText={setLargeText} mode={mode} setMode={setMode} /> :
    <Dashboard taxpayer={taxpayer} draft={draft} activity={activity} progress={progress} tax={tax} submitted={submitted} />;

  return (
    <>
      {shell(page)}
      {chat && <Chat onClose={() => setChat(false)} />}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      {account && <AccountDialog taxpayer={taxpayer} onSave={(next) => { setTaxpayer(next); save(); }} onClose={() => setAccount(false)} onLogout={() => { try { localStorage.removeItem(storageKey); localStorage.removeItem(userKey); } catch { /* noop */ } setLoggedIn(false); setAccount(false); }} />}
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
