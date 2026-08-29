export interface TaxDictionaryEntry {
  term: string;
  category: 'income' | 'deduction' | 'compliance' | 'regime' | 'forms';
  title: string;
  simpleExplanation: string;
  example?: string;
}

export const TAX_DICTIONARY: Record<string, TaxDictionaryEntry> = {
  'TDS': {
    term: 'TDS',
    category: 'compliance',
    title: 'Tax Deducted at Source',
    simpleExplanation: 'Tax your employer or bank already deducted and paid to the Government on your behalf before paying you.',
    example: 'If your monthly salary is ₹1,00,000 and ₹10,000 was deducted as TDS, you receive ₹90,000 in your account.'
  },
  'HRA': {
    term: 'HRA',
    category: 'deduction',
    title: 'House Rent Allowance',
    simpleExplanation: 'A tax exemption that lowers your taxable salary if you live in a rented home and pay monthly rent.',
    example: 'Reduces taxable income based on actual rent paid minus 10% of basic salary.'
  },
  '80C': {
    term: '80C',
    category: 'deduction',
    title: 'Section 80C Tax-Saving Investments',
    simpleExplanation: 'Lets you reduce up to ₹1,50,000 from your taxable income for savings like EPF, PPF, ELSS funds, life insurance, or school tuition fees.',
    example: 'Investing ₹1.5 Lakhs in PPF/ELSS saves up to ₹46,800 under the Old Regime.'
  },
  '80D': {
    term: '80D',
    category: 'deduction',
    title: 'Section 80D Health Insurance',
    simpleExplanation: 'Tax deduction for medical insurance premiums paid for yourself, family, or senior citizen parents.',
    example: 'Up to ₹25,000 for self/family and up to ₹50,000 for senior parents.'
  },
  'Section 115BAC': {
    term: 'Section 115BAC',
    category: 'regime',
    title: 'New Tax Regime',
    simpleExplanation: 'Simplified tax system with lower tax slab rates, without needing investment receipts or rent proofs.',
    example: 'Annual income up to ₹7.75 Lakhs has zero net tax liability due to statutory rebate.'
  },
  'New Regime': {
    term: 'New Regime',
    category: 'regime',
    title: 'Default Tax Regime (115BAC)',
    simpleExplanation: 'The modern default filing option featuring lower slab rates and a ₹75,000 standard deduction with zero paperwork.',
  },
  'Old Regime': {
    term: 'Old Regime',
    category: 'regime',
    title: 'Traditional Tax Regime',
    simpleExplanation: 'The traditional option that allows itemized deductions (80C, 80D, HRA, home loan interest) to lower taxable income.',
  },
  'AIS': {
    term: 'AIS',
    category: 'compliance',
    title: 'Annual Information Statement',
    simpleExplanation: 'Your comprehensive financial report card showing all salary, dividends, interest, and stock sales reported to the tax dept.',
  },
  'Form 26AS': {
    term: 'Form 26AS',
    category: 'compliance',
    title: 'Tax Credit Statement',
    simpleExplanation: 'Official tax passbook showing all tax deposited against your PAN by employers, banks, or yourself.',
  },
  'Capital Gains': {
    term: 'Capital Gains',
    category: 'income',
    title: 'Profit on Investments / Property',
    simpleExplanation: 'Profits earned when you sell investments like shares, mutual funds, gold, or real estate at a higher price than you bought them.',
  },
  'Standard Deduction': {
    term: 'Standard Deduction',
    category: 'deduction',
    title: 'Flat Salaried Exemption',
    simpleExplanation: 'A flat ₹75,000 deduction automatically subtracted from your salary before calculating tax — no receipts or proofs required.',
  },
  'CPC': {
    term: 'CPC',
    category: 'compliance',
    title: 'Centralized Processing Centre',
    simpleExplanation: 'The automated technology facility in Bengaluru that processes filed returns and triggers tax refund bank transfers.',
  },
  'DIN': {
    term: 'DIN',
    category: 'compliance',
    title: 'Document Identification Number',
    simpleExplanation: 'A unique 20-digit tracking number on every genuine Income Tax notice. If a notice has no DIN, it is invalid.',
  },
  'ITR-1': {
    term: 'ITR-1',
    category: 'forms',
    title: 'Sahaj Return Form',
    simpleExplanation: 'The simple return form for resident individuals with income up to ₹50 Lakhs from salary, one house, or interest.',
  },
  'Challan 280': {
    term: 'Challan 280',
    category: 'compliance',
    title: 'Advance / Self-Assessment Payment Slip',
    simpleExplanation: 'The official payment receipt used to pay advance tax or self-assessment tax online via net banking or UPI.',
  },
  'EVC': {
    term: 'EVC',
    category: 'compliance',
    title: 'Electronic Verification Code',
    simpleExplanation: 'A 10-digit OTP generated via bank account or net banking to verify your tax return without sending physical paper.',
  }
};

export function lookupTaxTerm(term: string): TaxDictionaryEntry | null {
  if (!term) return null;
  const direct = TAX_DICTIONARY[term];
  if (direct) return direct;
  const lower = term.toLowerCase().trim();
  for (const key of Object.keys(TAX_DICTIONARY)) {
    if (key.toLowerCase() === lower || lower.includes(key.toLowerCase())) {
      return TAX_DICTIONARY[key];
    }
  }
  return null;
}
