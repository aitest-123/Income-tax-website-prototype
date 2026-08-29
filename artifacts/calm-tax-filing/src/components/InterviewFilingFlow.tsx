import React, { useState, useEffect } from 'react';
import {
  ArrowLeft, ArrowRight, Check, Sparkles, MessageCircle, HelpCircle, ShieldCheck,
  ChevronRight, Clock3, RotateCcw, Building2, Wallet, Landmark, FileText, CheckCircle2, UserCheck,
  AlertCircle, FileCheck2
} from 'lucide-react';
import { TaxGlossaryTerm } from './PlainEnglishToggle';
import { IncomeBreakdownChart } from './IncomeBreakdownChart';
import { FilingSessionController } from './FilingSessionController';
import { Link, useLocation } from 'wouter';

export interface InterviewFilingFlowProps {
  taxpayer: any;
  income: any;
  deductions: any;
  step?: string;
  setStep?: (s: any) => void;
  submitted?: boolean;
  onSave: (taxpayer: any, income: any, deductions: any) => void;
  onSubmit: (taxpayer: any, income: any, deductions: any) => void;
  onReviseReturn?: () => void;
  onSwitchToGuided: () => void;
  onReselectMode: () => void;
  onSimulateTraffic?: () => void;
  slotExpiresAt?: number | null;
  onSlotExpired?: () => void;
  onExitToDashboard?: () => void;
}

export function InterviewFilingFlow({
  taxpayer,
  income,
  deductions,
  step,
  setStep,
  submitted = false,
  onSave,
  onSubmit,
  onReviseReturn,
  onSwitchToGuided,
  onReselectMode,
  onSimulateTraffic,
  slotExpiresAt,
  onSlotExpired,
  onExitToDashboard
}: InterviewFilingFlowProps) {
  // Step index for the 9 interview questions (defaults to Step 8 if already submitted)
  const [stepIndex, setStepIndex] = useState(submitted ? 8 : 0);

  // If submitted state changes, automatically advance to Review & Submission
  useEffect(() => {
    if (submitted) {
      setStepIndex(8);
    }
  }, [submitted]);

  // Synchronize data from parent when taxpayer/income/deductions update from Guided Mode
  useEffect(() => {
    if (taxpayer) {
      if (taxpayer.pan) setPan(taxpayer.pan);
      if (taxpayer.name) setName(taxpayer.name);
      if (taxpayer.email) setEmail(taxpayer.email);
      if (taxpayer.address) setAddress(taxpayer.address);
      if (taxpayer.mobile) setMobile(taxpayer.mobile);
    }
    if (income) {
      if (income.salary !== undefined) {
        setHasSalary(Number(income.salary) > 0);
        setSalaryAmt(income.salary || '0');
      }
      if (income.interest !== undefined) {
        setHasInterest(Number(income.interest) > 0);
        setFdInterest(income.interest || '0');
      }
      if (income.houseProperty !== undefined) {
        setIsPropertyLetOut(Number(income.houseProperty) > 0);
        setRentReceived(income.houseProperty || '0');
      }
    }
    if (deductions) {
      if (deductions.section80C !== undefined) {
        setHas80C(Number(deductions.section80C) > 0);
        setAmt80C(deductions.section80C || '0');
      }
      if (deductions.section80D !== undefined) {
        setHas80D(Number(deductions.section80D) > 0);
        setAmt80DSelf(deductions.section80D || '0');
      }
      if (deductions.homeLoan !== undefined) {
        setHasHouseLoan(Number(deductions.homeLoan) > 0);
        setHouseLoanAmt(deductions.homeLoan || '0');
      }
    }
  }, [taxpayer, income, deductions]);

  // 1. Assessee & Identification
  const [pan, setPan] = useState(taxpayer?.pan || 'BCTPM4821K');
  const [name, setName] = useState(taxpayer?.name || 'Aarav Menon');
  const [email, setEmail] = useState(taxpayer?.email || 'aarav.menon@outlook.in');
  const [mobile, setMobile] = useState(taxpayer?.mobile || '9876543210');
  const [aadhaar, setAadhaar] = useState('543287651234');
  const [address, setAddress] = useState(taxpayer?.address || '24, Indiranagar, Bengaluru, Karnataka 560038');
  const [dob, setDob] = useState('1992-06-15');
  const [bankAccount, setBankAccount] = useState('009210400012849');
  const [ifsc, setIfsc] = useState('HDFC0000092');

  // 2. Seventh Proviso Disclosures (Section 139(1))
  const [hasHighDeposit, setHasHighDeposit] = useState(false);
  const [hasForeignTravel, setHasForeignTravel] = useState(false);
  const [hasElectricityHigh, setHasElectricityHigh] = useState(false);

  // 3. Salary Income (Head 1)
  const [hasSalary, setHasSalary] = useState(Number(income?.salary || 0) > 0 || true);
  const [salaryAmt, setSalaryAmt] = useState(income?.salary ? String(income.salary) : '1284000');
  const [hraExempt, setHraExempt] = useState('0');
  const [profTax, setProfTax] = useState('2400');

  // 4. House Property (Head 2)
  const [hasHouseLoan, setHasHouseLoan] = useState(Number(deductions?.homeLoan || 0) > 0);
  const [houseLoanAmt, setHouseLoanAmt] = useState(deductions?.homeLoan ? String(deductions.homeLoan) : '0');
  const [isPropertyLetOut, setIsPropertyLetOut] = useState(false);
  const [rentReceived, setRentReceived] = useState(income?.houseProperty ? String(income.houseProperty) : '0');

  // 5. Other Sources Income (Head 3)
  const [hasInterest, setHasInterest] = useState(Number(income?.interest || 0) > 0 || true);
  const [savingsInterest, setSavingsInterest] = useState('12500');
  const [fdInterest, setFdInterest] = useState(income?.interest ? String(income.interest) : '18400');
  const [dividendIncome, setDividendIncome] = useState('3500');

  // 6. Chapter VI-A Deductions
  const [has80C, setHas80C] = useState(Number(deductions?.section80C || 0) > 0 || true);
  const [amt80C, setAmt80C] = useState(deductions?.section80C ? String(deductions.section80C) : '150000');
  const [has80D, setHas80D] = useState(Number(deductions?.section80D || 0) > 0 || true);
  const [amt80DSelf, setAmt80DSelf] = useState(deductions?.section80D ? String(deductions.section80D) : '25000');
  const [amt80DParents, setAmt80DParents] = useState('0');
  const [hasNPS, setHasNPS] = useState(false);
  const [amtNPS, setAmtNPS] = useState('0');

  // 7. Taxes Paid & TDS Credits
  const [tdsSalary, setTdsSalary] = useState('64500');
  const [tdsOther, setTdsOther] = useState('1840');
  const [advanceTaxPaid, setAdvanceTaxPaid] = useState('0');

  // 8. Regime Choice
  const [preferredRegime, setPreferredRegime] = useState<'new' | 'old'>('new');
  const [declarationAccepted, setDeclarationAccepted] = useState(true);

  const stepsList = [
    { id: 'assessee', title: 'Taxpayer KYC & Bank', schedule: 'personal' },
    { id: 'proviso', title: 'High-Value Disclosures', schedule: 'personal' },
    { id: 'salary', title: 'Salary Income', schedule: 'income' },
    { id: 'house', title: 'House Property & Loan', schedule: 'income' },
    { id: 'interest', title: 'Other Sources & FD', schedule: 'income' },
    { id: 'deductions', title: 'Chapter VI-A Savings', schedule: 'deductions' },
    { id: 'taxes_paid', title: 'TDS & Tax Credits', schedule: 'computation' },
    { id: 'regime', title: 'Regime Evaluation', schedule: 'computation' },
    { id: 'review', title: 'Review & Submit', schedule: 'preview' }
  ];

  const currentStepInfo = stepsList[stepIndex];
  const progressPercent = submitted ? 100 : Math.round(((stepIndex + 1) / stepsList.length) * 100);

  // Compile full statutory data
  const compileData = () => {
    const updatedTaxpayer = {
      ...taxpayer,
      pan: pan.toUpperCase(),
      name,
      email,
      mobile,
      aadhaar,
      address,
      dob,
      bankAccount,
      ifsc
    };

    const totalOtherSources = (Number(savingsInterest || 0) + Number(fdInterest || 0) + Number(dividendIncome || 0));
    const updatedIncome = {
      ...income,
      salary: hasSalary ? salaryAmt : '0',
      interest: hasInterest ? String(totalOtherSources) : '0',
      houseProperty: isPropertyLetOut ? rentReceived : '0'
    };

    const total80D = Number(amt80DSelf || 0) + Number(amt80DParents || 0);
    const updatedDeductions = {
      ...deductions,
      section80C: has80C ? amt80C : '0',
      section80D: has80D ? String(total80D) : '0',
      homeLoan: hasHouseLoan ? houseLoanAmt : '0'
    };

    return { updatedTaxpayer, updatedIncome, updatedDeductions };
  };

  // Sync to parent and global step state
  const syncToParent = (nextIdx?: number) => {
    const idx = nextIdx !== undefined ? nextIdx : stepIndex;
    const { updatedTaxpayer, updatedIncome, updatedDeductions } = compileData();
    onSave(updatedTaxpayer, updatedIncome, updatedDeductions);
    if (setStep && stepsList[idx]) {
      setStep(stepsList[idx].schedule);
    }
  };

  const handleNext = () => {
    const nextIdx = Math.min(stepsList.length - 1, stepIndex + 1);
    setStepIndex(nextIdx);
    syncToParent(nextIdx);
  };

  const handleBack = () => {
    const prevIdx = Math.max(0, stepIndex - 1);
    setStepIndex(prevIdx);
    syncToParent(prevIdx);
  };

  const fillPrototypeData = () => {
    setPan('BCTPM4821K');
    setName('Aarav Menon');
    setEmail('aarav.menon@outlook.in');
    setMobile('9876543210');
    setAadhaar('543287651234');
    setAddress('24, Indiranagar, Bengaluru, Karnataka 560038');
    setDob('1988-08-15');
    setBankAccount('009210400012849');
    setIfsc('HDFC0000092');
    setHasSalary(true);
    setSalaryAmt('1284000');
    setHraExempt('120000');
    setProfTax('2400');
    setHasHouseLoan(true);
    setHouseLoanAmt('180000');
    setHasInterest(true);
    setSavingsInterest('12500');
    setFdInterest('18400');
    setDividendIncome('3500');
    setHas80C(true);
    setAmt80C('150000');
    setHas80D(true);
    setAmt80DSelf('25000');
    setAmt80DParents('30000');
    setHasNPS(true);
    setAmtNPS('50000');
    setTdsSalary('64500');
    setTdsOther('1840');
    setPreferredRegime('new');
    setStepIndex(8); // Jump directly to Review & Calculations step

    const updatedTaxpayer = {
      ...taxpayer,
      pan: 'BCTPM4821K',
      name: 'Aarav Menon',
      email: 'aarav.menon@outlook.in',
      mobile: '9876543210',
      aadhaar: '543287651234',
      address: '24, Indiranagar, Bengaluru, Karnataka 560038',
      dob: '1988-08-15',
      bankAccount: '009210400012849',
      ifsc: 'HDFC0000092'
    };
    const updatedIncome = {
      ...income,
      salary: '1284000',
      interest: '34400',
      houseProperty: '0'
    };
    const updatedDeductions = {
      ...deductions,
      section80C: '150000',
      section80D: '55000',
      homeLoan: '180000'
    };
    onSave(updatedTaxpayer, updatedIncome, updatedDeductions);
    if (setStep) setStep('preview');
  };

  useEffect(() => {
    const handleAutofill = () => fillPrototypeData();
    window.addEventListener('portal:autofill', handleAutofill);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        fillPrototypeData();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('portal:autofill', handleAutofill);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const handleSubmitFinal = () => {
    const { updatedTaxpayer, updatedIncome, updatedDeductions } = compileData();
    if (setStep) setStep('submit');
    onSubmit(updatedTaxpayer, updatedIncome, updatedDeductions);
  };

  // Financial Calculations for AY 2025-26
  const grossSalaryNum = hasSalary ? Number(salaryAmt || 0) : 0;
  const totalOtherSourcesNum = hasInterest ? (Number(savingsInterest || 0) + Number(fdInterest || 0) + Number(dividendIncome || 0)) : 0;
  const housePropertyNet = isPropertyLetOut ? Number(rentReceived || 0) : 0;
  const grossTotal = grossSalaryNum + totalOtherSourcesNum + housePropertyNet;

  // AY 2025-26 Finance Act 2024:
  // Standard Deduction: ₹75,000 for New Regime, ₹50,000 for Old Regime
  const stdDeductionNew = hasSalary ? 75000 : 0;
  const stdDeductionOld = hasSalary ? 50000 : 0;

  // Chapter VI-A deductions under Old Regime
  const ded80C = has80C ? Math.min(150000, Number(amt80C || 0)) : 0;
  const ded80D = has80D ? (Math.min(25000, Number(amt80DSelf || 0)) + Math.min(50000, Number(amt80DParents || 0))) : 0;
  const dedNPS = hasNPS ? Math.min(50000, Number(amtNPS || 0)) : 0;
  const dedHomeLoan = hasHouseLoan ? Math.min(200000, Number(houseLoanAmt || 0)) : 0;
  const ded80TTA = hasInterest ? Math.min(10000, Number(savingsInterest || 0)) : 0;
  const totalOldDeductions = ded80C + ded80D + dedNPS + dedHomeLoan + ded80TTA;

  const taxableIncomeNew = Math.max(0, grossTotal - stdDeductionNew);
  const taxableIncomeOld = Math.max(0, grossTotal - stdDeductionOld - totalOldDeductions);

  // New Regime calculation AY 2025-26
  let taxNew = 0;
  if (taxableIncomeNew <= 700000) {
    taxNew = 0; // Section 87A rebate
  } else {
    // 0-3L: 0, 3-7L: 5%, 7-10L: 10%, 10-12L: 15%, 12-15L: 20%, >15L: 30%
    if (taxableIncomeNew > 300000) taxNew += Math.min(400000, taxableIncomeNew - 300000) * 0.05;
    if (taxableIncomeNew > 700000) taxNew += Math.min(300000, taxableIncomeNew - 700000) * 0.10;
    if (taxableIncomeNew > 1000000) taxNew += Math.min(200000, taxableIncomeNew - 1000000) * 0.15;
    if (taxableIncomeNew > 1200000) taxNew += Math.min(300000, taxableIncomeNew - 1200000) * 0.20;
    if (taxableIncomeNew > 1500000) taxNew += (taxableIncomeNew - 1500000) * 0.30;
    taxNew = Math.round(taxNew * 1.04); // 4% cess
  }

  // Old Regime calculation
  let taxOld = 0;
  if (taxableIncomeOld <= 500000) {
    taxOld = 0;
  } else {
    if (taxableIncomeOld > 250000) taxOld += Math.min(250000, taxableIncomeOld - 250000) * 0.05;
    if (taxableIncomeOld > 500000) taxOld += Math.min(500000, taxableIncomeOld - 500000) * 0.20;
    if (taxableIncomeOld > 1000000) taxOld += (taxableIncomeOld - 1000000) * 0.30;
    taxOld = Math.round(taxOld * 1.04);
  }

  const inr = (v: number) => '₹' + v.toLocaleString('en-IN');
  const bestSavings = Math.max(0, taxOld - taxNew);
  const totalTdsCredits = Number(tdsSalary || 0) + Number(tdsOther || 0) + Number(advanceTaxPaid || 0);
  const chosenTax = preferredRegime === 'new' ? taxNew : taxOld;
  const netPayable = Math.max(0, chosenTax - totalTdsCredits);
  const refundDue = Math.max(0, totalTdsCredits - chosenTax);

  return (
    <main className="mx-auto max-w-[850px] px-3.5 sm:px-4 py-5 sm:py-8 md:px-8 space-y-5 sm:space-y-6">
      {/* Synchronized 10-Min Session Timer & 1-Min Inactivity Alert */}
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
                ITR for AY 2025-26 Successfully Transmitted to CPC Bengaluru
              </p>
              <p className="text-[11px] text-emerald-700 dark:text-emerald-300">
                Acknowledgement Ref: <strong>ACK-2025-948102</strong> · e-Verification pending within 30 days
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onReviseReturn ? onReviseReturn() : setStepIndex(0)}
              className="text-xs font-bold border border-emerald-500/40 bg-card hover:bg-secondary text-foreground px-3 py-1.5 rounded-xl transition-all cursor-pointer"
            >
              Revise Return u/s 139(5)
            </button>
            <Link
              href="/submissions"
              className="text-xs font-bold bg-primary text-primary-foreground hover:opacity-90 px-3 py-1.5 rounded-xl transition-all cursor-pointer"
            >
              View in Submissions →
            </Link>
          </div>
        </div>
      )}

      {/* Top Header: Controls and Mode Switchers */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0">
            <MessageCircle size={18} />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">Ask-Me Mode (QuickChat)</h2>
            <p className="text-[11px] text-muted-foreground">Statutory ITR-1 Sahaj · AY 2025-26 Law</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none w-full sm:w-auto -mx-1 px-1 sm:mx-0 sm:px-0 shrink-0">
          {/* Fill Prototype Data Button */}
          <button
            type="button"
            onClick={fillPrototypeData}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary px-3 py-1.5 text-xs font-bold transition-all shadow-xs cursor-pointer"
            title="Fill with realistic prototype disclosures & preview calculations (Alt+F)"
          >
            <Sparkles size={13} className="text-primary" />
            <span>Fill Prototype Data</span>
            <span className="text-[10px] font-mono bg-primary/20 px-1.5 py-0.2 rounded text-primary hidden sm:inline">Alt+F</span>
          </button>

          {/* Waiting Room Simulator Button */}
          {onSimulateTraffic && (
            <button
              type="button"
              onClick={onSimulateTraffic}
              className="flex shrink-0 items-center gap-1.5 rounded-xl border bg-secondary/50 hover:bg-secondary px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-all cursor-pointer"
              title="Launch Peak Season Waiting Room Queue Simulator"
            >
              <Clock3 size={13} className="text-amber-500" />
              <span>Waiting Room</span>
            </button>
          )}

          {/* Reselect Mode Button (Back to selection window) */}
          <button
            type="button"
            onClick={onReselectMode}
            className="shrink-0 text-xs font-bold text-muted-foreground hover:text-foreground border rounded-xl px-3 py-1.5 hover:bg-secondary transition-colors cursor-pointer"
            title="Back to Mode Selection Screen"
          >
            ← Reselect Mode
          </button>

          {/* Direct Switch to Guided Schedules (Jumps directly into Guided Mode) */}
          <button
            type="button"
            onClick={onSwitchToGuided}
            className="shrink-0 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/15 border border-primary/25 rounded-xl px-3 py-1.5 transition-all flex items-center gap-1 cursor-pointer"
            title="Jump directly to Guided Schedules"
          >
            <span>Switch to Guided Mode</span>
            <ChevronRight size={13} />
          </button>
        </div>
      </div>

      {/* Synchronized Progress Bar with Question Counter */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
          <span>Question {stepIndex + 1} of {stepsList.length}: <strong>{currentStepInfo.title}</strong></span>
          <span className="font-mono text-primary font-bold">{progressPercent}% complete</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-secondary/80 border p-0.5">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Active Question Card */}
      <div className="rounded-2xl sm:rounded-3xl border-2 border-border/80 bg-card p-4 sm:p-6 md:p-8 shadow-sm space-y-5 sm:space-y-6 animate-in fade-in duration-200">
        {submitted && stepIndex !== 8 && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 sm:p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <ShieldCheck size={16} className="text-amber-600 dark:text-amber-400 shrink-0" />
              <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Interview Locked: Return already filed with CPC (ACK-2025-948102)
              </p>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => setStepIndex(8)}
                className="text-xs font-bold bg-primary text-primary-foreground hover:opacity-90 px-3 py-1.5 rounded-lg transition-all cursor-pointer shadow-xs"
              >
                View Filed Receipt & Graphs →
              </button>
              {onReviseReturn && (
                <button
                  type="button"
                  onClick={onReviseReturn}
                  className="text-xs font-bold border border-amber-500/40 bg-card hover:bg-secondary text-foreground px-3 py-1.5 rounded-lg transition-all cursor-pointer shadow-xs"
                >
                  Unlock & Revise u/s 139(5)
                </button>
              )}
            </div>
          </div>
        )}
        <fieldset disabled={submitted} className="space-y-5 sm:space-y-6">
        
        {/* Step 0: Assessee Identification & Statutory Bank Particulars */}
        {stepIndex === 0 && (
          <div className="space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                <UserCheck size={14} /> Part A General · Assessee Particulars
              </span>
              <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                ✓ Aadhaar Linked u/s 139AA
              </span>
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-foreground leading-snug">
              Confirm your statutory taxpayer identity and refund bank.
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              These details must match your Permanent Account Number database. Tax refunds approved by CPC will be credited directly to this pre-validated account.
            </p>

            <div className="grid gap-3 sm:gap-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Permanent Account Number (PAN)</label>
                <input
                  type="text"
                  maxLength={10}
                  value={pan}
                  onChange={e => setPan(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-mono font-bold uppercase outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Full Legal Name (as per PAN)</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-bold outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">12-Digit Linked Aadhaar Number</label>
                <input
                  type="text"
                  maxLength={12}
                  value={aadhaar}
                  onChange={e => setAadhaar(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Date of Birth (YYYY-MM-DD)</label>
                <input
                  type="date"
                  value={dob}
                  onChange={e => setDob(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-bold outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Primary Mobile (for OTP)</label>
                <input
                  type="text"
                  maxLength={10}
                  value={mobile}
                  onChange={e => setMobile(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Primary Email Address</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-bold outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Residential Address & PIN</label>
                <input
                  type="text"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-medium outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Refund Bank Account Number</label>
                <input
                  type="text"
                  value={bankAccount}
                  onChange={e => setBankAccount(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-muted-foreground uppercase">Bank IFSC Code</label>
                <input
                  type="text"
                  value={ifsc}
                  onChange={e => setIfsc(e.target.value.toUpperCase())}
                  className="w-full rounded-xl border bg-background px-3.5 py-2.5 min-h-[44px] text-sm sm:text-xs font-mono font-bold uppercase outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 1: Seventh Proviso to Section 139(1) */}
        {stepIndex === 1 && (
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <ShieldCheck size={14} /> Statutory Disclosures · 7th Proviso to Section 139(1)
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Did you incur any high-value transactions during the Financial Year?
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Mandatory government verification questions under Section 139(1) of the Income-tax Act:
            </p>

            <div className="space-y-3 pt-2">
              <label className="flex items-center justify-between rounded-2xl border p-4 hover:bg-secondary/40 transition-colors cursor-pointer">
                <div className="pr-4">
                  <p className="text-xs font-bold text-foreground">Current Account Deposits &gt; ₹1 Crore</p>
                  <p className="text-[11px] text-muted-foreground">Deposited aggregate amount exceeding ₹1 Cr in one or more current accounts.</p>
                </div>
                <input
                  type="checkbox"
                  checked={hasHighDeposit}
                  onChange={e => setHasHighDeposit(e.target.checked)}
                  className="h-4 w-4 rounded text-primary focus:ring-ring"
                />
              </label>

              <label className="flex items-center justify-between rounded-2xl border p-4 hover:bg-secondary/40 transition-colors cursor-pointer">
                <div className="pr-4">
                  <p className="text-xs font-bold text-foreground">Foreign Travel Expenditure &gt; ₹2 Lakhs</p>
                  <p className="text-[11px] text-muted-foreground">Incurred expenditure of an amount exceeding ₹2 Lakhs for foreign travel for self or any other person.</p>
                </div>
                <input
                  type="checkbox"
                  checked={hasForeignTravel}
                  onChange={e => setHasForeignTravel(e.target.checked)}
                  className="h-4 w-4 rounded text-primary focus:ring-ring"
                />
              </label>

              <label className="flex items-center justify-between rounded-2xl border p-4 hover:bg-secondary/40 transition-colors cursor-pointer">
                <div className="pr-4">
                  <p className="text-xs font-bold text-foreground">Electricity Bill Payment &gt; ₹1 Lakh</p>
                  <p className="text-[11px] text-muted-foreground">Incurred expenditure of an amount exceeding ₹1 Lakh towards electricity consumption during the year.</p>
                </div>
                <input
                  type="checkbox"
                  checked={hasElectricityHigh}
                  onChange={e => setHasElectricityHigh(e.target.checked)}
                  className="h-4 w-4 rounded text-primary focus:ring-ring"
                />
              </label>
            </div>
          </div>
        )}

        {/* Step 2: Salary Income (Head 1) */}
        {stepIndex === 2 && (
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <BriefcaseIcon /> Head 1 · Income from Salary / Pension
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Did you receive salary or pension from an employer this year?
            </h3>
            <p className="text-xs text-muted-foreground">
              Includes gross salary, perquisites, and allowances reported under Section 17(1) of Form 16.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => setHasSalary(true)}
                className={`rounded-2xl border-2 p-3.5 sm:p-4 text-center font-bold text-xs min-h-[46px] transition-all cursor-pointer ${
                  hasSalary ? 'border-primary bg-primary/10 text-primary shadow-xs' : 'hover:bg-secondary'
                }`}
              >
                Yes, received salary / pension
              </button>
              <button
                type="button"
                onClick={() => setHasSalary(false)}
                className={`rounded-2xl border-2 p-3.5 sm:p-4 text-center font-bold text-xs min-h-[46px] transition-all cursor-pointer ${
                  !hasSalary ? 'border-primary bg-primary/10 text-primary shadow-xs' : 'hover:bg-secondary'
                }`}
              >
                No salary earnings
              </button>
            </div>

            {hasSalary && (
              <div className="rounded-2xl border bg-secondary/20 p-5 space-y-4 animate-in fade-in duration-150">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-foreground">
                    Gross Annual Salary u/s 17(1) from Form 16 (₹)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-2.5 text-xs font-bold text-muted-foreground">₹</span>
                    <input
                      type="number"
                      value={salaryAmt}
                      onChange={e => setSalaryAmt(e.target.value)}
                      className="w-full rounded-xl border bg-background pl-8 pr-4 py-2.5 text-xs font-mono font-bold outline-none focus:ring-2 focus:ring-ring"
                      placeholder="e.g. 1284000"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-muted-foreground">
                      Exempt Allowances u/s 10 (HRA, LTA)
                    </label>
                    <input
                      type="number"
                      value={hraExempt}
                      onChange={e => setHraExempt(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs font-mono outline-none"
                      placeholder="0"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-bold text-muted-foreground">
                      Professional Tax u/s 16(iii) (Max ₹2,500)
                    </label>
                    <input
                      type="number"
                      value={profTax}
                      onChange={e => setProfTax(e.target.value)}
                      className="w-full rounded-xl border bg-background px-3 py-2 text-xs font-mono outline-none"
                      placeholder="2400"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <Sparkles size={16} className="shrink-0 text-emerald-600" />
                  <span>
                    <strong>AY 2025-26 Budget Relief:</strong> A flat <TaxGlossaryTerm term="Standard Deduction">Standard Deduction</TaxGlossaryTerm> of <strong>₹75,000</strong> (New Regime) or ₹50,000 (Old Regime) is automatically deducted u/s 16(ia).
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 3: House Property & Loan Interest (Head 2) */}
        {stepIndex === 3 && (
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <Building2 size={14} /> Head 2 · Income from House Property
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Do you own house property, pay home loan interest, or receive rental income?
            </h3>
            <p className="text-xs text-muted-foreground">
              Under Section 24(b), deduction up to ₹2,00,000 for self-occupied home loan interest is allowable under the Old Tax Regime.
            </p>

            <div className="space-y-3 pt-1">
              <label className="flex items-center justify-between rounded-2xl border p-4 hover:bg-secondary/40 transition-colors cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-foreground">Housing Loan Interest on Self-Occupied Home u/s 24(b)</p>
                  <p className="text-[11px] text-muted-foreground">Claim interest certificate issued by your home loan lending bank (Max ₹2 Lakhs).</p>
                </div>
                <input
                  type="checkbox"
                  checked={hasHouseLoan}
                  onChange={e => setHasHouseLoan(e.target.checked)}
                  className="h-4 w-4 rounded text-primary focus:ring-ring"
                />
              </label>

              {hasHouseLoan && (
                <div className="rounded-xl border bg-secondary/30 p-4 space-y-1.5 animate-in fade-in duration-150">
                  <label className="block text-xs font-bold text-foreground">Annual Interest Amount Paid (₹)</label>
                  <input
                    type="number"
                    value={houseLoanAmt}
                    onChange={e => setHouseLoanAmt(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                    placeholder="e.g. 180000"
                  />
                </div>
              )}

              <label className="flex items-center justify-between rounded-2xl border p-4 hover:bg-secondary/40 transition-colors cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-foreground">Let-out Property with Rental Earnings</p>
                  <p className="text-[11px] text-muted-foreground">Rent received from tenant. 30% statutory deduction u/s 24(a) will be deducted automatically.</p>
                </div>
                <input
                  type="checkbox"
                  checked={isPropertyLetOut}
                  onChange={e => setIsPropertyLetOut(e.target.checked)}
                  className="h-4 w-4 rounded text-primary focus:ring-ring"
                />
              </label>

              {isPropertyLetOut && (
                <div className="rounded-xl border bg-secondary/30 p-4 space-y-1.5 animate-in fade-in duration-150">
                  <label className="block text-xs font-bold text-foreground">Net Annual Rent Received (₹)</label>
                  <input
                    type="number"
                    value={rentReceived}
                    onChange={e => setRentReceived(e.target.value)}
                    className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                    placeholder="e.g. 180000"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Step 4: Other Sources & Dividends (Head 3) */}
        {stepIndex === 4 && (
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <Landmark size={14} /> Head 3 · Income from Other Sources
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Did you receive interest from bank savings, fixed deposits, or dividends?
            </h3>
            <p className="text-xs text-muted-foreground">
              All interest figures are corroborated with your official Annual Information Statement (<TaxGlossaryTerm term="AIS">AIS</TaxGlossaryTerm>) and <TaxGlossaryTerm term="Form 26AS">Form 26AS</TaxGlossaryTerm>.
            </p>

            <div className="grid gap-3 pt-1">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-foreground">Savings Bank Accounts Interest (₹)</label>
                <input
                  type="number"
                  value={savingsInterest}
                  onChange={e => setSavingsInterest(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="e.g. 12500"
                />
                <p className="text-[10px] text-muted-foreground">💡 Under Old Regime, up to ₹10,000 is tax-exempt u/s 80TTA.</p>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-foreground">Fixed Deposit (FD) & Recurring Deposit Interest (₹)</label>
                <input
                  type="number"
                  value={fdInterest}
                  onChange={e => setFdInterest(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="e.g. 18400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-foreground">Dividend Income from Shares & Mutual Funds (₹)</label>
                <input
                  type="number"
                  value={dividendIncome}
                  onChange={e => setDividendIncome(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="e.g. 3500"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Chapter VI-A Deductions */}
        {stepIndex === 5 && (
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <Wallet size={14} /> Chapter VI-A Statutory Deductions (Old Regime)
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Disclose your investments and medical insurance payments.
            </h3>
            <p className="text-xs text-muted-foreground">
              These deductions lower your taxable income if you elect to file under the Old Tax Regime.
            </p>

            <div className="space-y-3 pt-1">
              <div className="rounded-2xl border p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground"><TaxGlossaryTerm term="80C">Section 80C</TaxGlossaryTerm> (EPF, PPF, ELSS, Life Insurance, Tuition)</span>
                  <span className="text-[10px] font-bold text-muted-foreground">Max ₹1,50,000</span>
                </div>
                <input
                  type="number"
                  value={amt80C}
                  onChange={e => setAmt80C(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="150000"
                />
              </div>

              <div className="rounded-2xl border p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground"><TaxGlossaryTerm term="80D">Section 80D</TaxGlossaryTerm> Health Insurance (Self & Family)</span>
                  <span className="text-[10px] font-bold text-muted-foreground">Max ₹25,000</span>
                </div>
                <input
                  type="number"
                  value={amt80DSelf}
                  onChange={e => setAmt80DSelf(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="25000"
                />
              </div>

              <div className="rounded-2xl border p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">Section 80CCD(1B) National Pension System (NPS Tier 1)</span>
                  <span className="text-[10px] font-bold text-muted-foreground">Extra ₹50,000</span>
                </div>
                <input
                  type="number"
                  value={amtNPS}
                  onChange={e => { setAmtNPS(e.target.value); setHasNPS(Number(e.target.value) > 0); }}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="0"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 6: Taxes Paid & TDS Reconciliation */}
        {stepIndex === 6 && (
          <div className="space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <FileText size={14} /> Schedule Taxes Paid · TDS & Advance Tax
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Confirm taxes already deducted by employers or banks.
            </h3>
            <p className="text-xs text-muted-foreground">
              TDS credits are credited against your final calculated tax liability. Excess TDS results in an immediate tax refund.
            </p>

            <div className="grid gap-3 pt-1">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-foreground">TDS Deducted by Employer (Form 16 Part A) (₹)</label>
                <input
                  type="number"
                  value={tdsSalary}
                  onChange={e => setTdsSalary(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="64500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-foreground">TDS on Interest & Other Incomes (<TaxGlossaryTerm term="Form 26AS">Form 26AS</TaxGlossaryTerm>) (₹)</label>
                <input
                  type="number"
                  value={tdsOther}
                  onChange={e => setTdsOther(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="1840"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-foreground">Advance Tax / Self-Assessment Tax Paid (Challan 280) (₹)</label>
                <input
                  type="number"
                  value={advanceTaxPaid}
                  onChange={e => setAdvanceTaxPaid(e.target.value)}
                  className="w-full rounded-xl border bg-background px-3.5 py-2 text-xs font-mono font-bold outline-none"
                  placeholder="0"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 7: Regime Comparison for AY 2025-26 */}
        {stepIndex === 7 && (
          <div className="space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
              <Sparkles size={14} /> Statutory Regime Evaluation · Section 115BAC
            </span>
            <h3 className="text-lg font-bold text-foreground">
              Select Your Tax Regime for Assessment Year 2025-26.
            </h3>
            <p className="text-xs text-muted-foreground">
              We evaluated your figures under both statutory tax regimes:
            </p>

            <div className="grid sm:grid-cols-2 gap-4 pt-1">
              <button
                type="button"
                onClick={() => setPreferredRegime('new')}
                className={`rounded-2xl border-2 p-4 sm:p-5 text-left space-y-3 transition-all cursor-pointer ${
                  preferredRegime === 'new'
                    ? 'border-primary bg-primary/10 shadow-md ring-2 ring-primary/30'
                    : 'hover:bg-secondary/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">New Regime (115BAC)</span>
                  <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[9px] font-bold border border-emerald-500/30">
                    Recommended Default
                  </span>
                </div>
                <div className="space-y-1 text-xs">
                  <p className="text-muted-foreground">Estimated Tax Liability:</p>
                  <p className="text-2xl font-bold font-mono text-primary">{inr(taxNew)}</p>
                  <p className="text-[11px] text-muted-foreground pt-1">
                    ✓ ₹75,000 Standard Deduction · Full 87A rebate up to ₹7.75L
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPreferredRegime('old')}
                className={`rounded-2xl border-2 p-4 sm:p-5 text-left space-y-3 transition-all cursor-pointer ${
                  preferredRegime === 'old'
                    ? 'border-primary bg-primary/10 shadow-md ring-2 ring-primary/30'
                    : 'hover:bg-secondary/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground">Old Tax Regime</span>
                  <span className="rounded-full bg-secondary text-muted-foreground px-2 py-0.5 text-[9px] font-bold border">
                    Itemized Deductions
                  </span>
                </div>
                <div className="space-y-1 text-xs">
                  <p className="text-muted-foreground">Estimated Tax Liability:</p>
                  <p className="text-2xl font-bold font-mono text-foreground">{inr(taxOld)}</p>
                  <p className="text-[11px] text-muted-foreground pt-1">
                    Allows 80C, 80D, 80CCD, and Housing Loan Interest
                  </p>
                </div>
              </button>
            </div>

            {bestSavings > 0 && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 sm:p-4 text-xs text-emerald-800 dark:text-emerald-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                <span>⚡ You save <strong>{inr(bestSavings)}</strong> by selecting the New Tax Regime!</span>
                <span className="font-bold uppercase text-[10px] bg-emerald-500/20 px-2 py-0.5 rounded">Optimal Option</span>
              </div>
            )}
          </div>
        )}
        </fieldset>

        {/* Step 8: Review, Income Breakdown Graph & Final Submission */}
        {stepIndex === 8 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-primary" />
                  Statutory Return Review & Electronic Submission
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Confirm your compiled figures before electronic transmission to CPC Bengaluru.
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-3 py-1 text-xs font-bold">
                Ready for CPC Filing
              </span>
            </div>

            {/* Mint/YNAB Visual Breakdown Graph */}
            <IncomeBreakdownChart
              income={{ salary: salaryAmt, interest: String(totalOtherSourcesNum) }}
              deductions={{ section80C: amt80C, section80D: amt80DSelf, homeLoan: houseLoanAmt }}
            />

            {/* Disclosures Ledger */}
            <div className="rounded-2xl border bg-secondary/20 p-4 text-xs divide-y">
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Assessee / PAN</span>
                <span className="font-bold text-foreground">{name} · {pan}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Gross Total Income (Heads 1, 2, 3)</span>
                <span className="font-mono font-bold text-foreground">{inr(grossTotal)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Standard Deduction Claimed u/s 16(ia)</span>
                <span className="font-mono font-bold text-primary">{inr(preferredRegime === 'new' ? stdDeductionNew : stdDeductionOld)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Chapter VI-A Deductions Claimed</span>
                <span className="font-mono font-bold text-foreground">{inr(preferredRegime === 'new' ? 0 : totalOldDeductions)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Net Taxable Income</span>
                <span className="font-mono font-bold text-foreground">{inr(preferredRegime === 'new' ? taxableIncomeNew : taxableIncomeOld)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">Gross Tax Payable (with 4% Cess)</span>
                <span className="font-mono font-bold text-foreground">{inr(chosenTax)}</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-muted-foreground">TDS & Advance Taxes Paid</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">− {inr(totalTdsCredits)}</span>
              </div>
              <div className="flex justify-between py-2.5 text-sm">
                <span className="font-bold text-foreground">
                  {refundDue > 0 ? 'Net Refund Claimable from CPC' : 'Net Tax Balance Payable'}
                </span>
                <span className={`font-mono font-extrabold ${refundDue > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-primary'}`}>
                  {refundDue > 0 ? inr(refundDue) : inr(netPayable)}
                </span>
              </div>
            </div>

            {/* Statutory Declaration Checkbox */}
            <label className="flex items-start gap-2.5 rounded-xl border bg-card p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={declarationAccepted}
                onChange={e => setDeclarationAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded text-primary focus:ring-ring"
              />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                I, <strong>{name}</strong>, holding PAN <strong>{pan}</strong>, solemnly declare that to the best of my knowledge and belief, the information given in this return is correct and complete and is in accordance with the provisions of the Income-tax Act, 1961.
              </p>
            </label>

            {/* Submission Button */}
            {!submitted ? (
              <button
                type="button"
                disabled={!declarationAccepted}
                onClick={handleSubmitFinal}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 text-sm font-bold text-primary-foreground shadow-lg hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer"
              >
                <Sparkles size={18} /> Submit Return & Electronically Sign (ITR-1)
              </button>
            ) : (
              <div className="py-6 text-center space-y-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-6 animate-in fade-in zoom-in-95 duration-200">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shadow-sm">
                  <CheckCircle2 size={28} />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[.15em] text-emerald-600 dark:text-emerald-400">
                    ✓ Return Filed Successfully
                  </p>
                  <h3 className="display-font mt-1.5 text-2xl md:text-3xl text-foreground">
                    ITR-1 Acknowledgment Generated
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted-foreground">
                    Acknowledgement Reference: <strong className="font-mono font-bold text-foreground">ACK-2025-948102</strong>. Both filing modes are synchronized and locked in read-only status.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <Link
                    href="/verify"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs font-bold text-primary-foreground shadow-md transition-all hover:opacity-90 active:scale-95 cursor-pointer"
                    data-testid="link-interview-e-verify"
                  >
                    <ShieldCheck size={16} /> Proceed to e-Verify (Aadhaar OTP)
                  </Link>
                  <Link
                    href="/submissions"
                    className="inline-flex items-center gap-2 rounded-xl border bg-secondary/80 hover:bg-secondary px-5 py-3 text-xs font-bold text-foreground transition-colors cursor-pointer"
                    data-testid="link-interview-submissions"
                  >
                    <FileCheck2 size={16} /> View Status & Download Summary
                  </Link>
                  {onReviseReturn && (
                    <button
                      type="button"
                      onClick={onReviseReturn}
                      className="inline-flex items-center gap-2 rounded-xl border border-primary/40 bg-card hover:bg-secondary px-4 py-3 text-xs font-bold text-foreground transition-colors cursor-pointer active:scale-95"
                      data-testid="button-interview-revise"
                    >
                      <FileCheck2 size={16} /> Unlock & Revise Return u/s 139(5)
                    </button>
                  )}
                  <Link
                    href="/preview"
                    className="inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    Return Breakdown
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Navigation Buttons */}
        <div className="flex items-center justify-between border-t pt-4">
          <button
            type="button"
            onClick={handleBack}
            disabled={stepIndex === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs font-bold text-foreground hover:bg-secondary disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} /> Back
          </button>

          {stepIndex < stepsList.length - 1 && (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-primary-foreground shadow-sm hover:opacity-95 transition-all cursor-pointer"
            >
              <span>Continue</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

function BriefcaseIcon() {
  return (
    <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  );
}
