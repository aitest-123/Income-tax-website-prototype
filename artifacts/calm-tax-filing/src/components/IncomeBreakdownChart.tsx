import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Wallet, PiggyBank, Building, Sparkles } from 'lucide-react';

interface IncomeBreakdownProps {
  income?: {
    salary?: string | number;
    interest?: string | number;
    houseProperty?: string | number;
    other?: string | number;
  };
  deductions?: {
    section80C?: string | number;
    section80D?: string | number;
    homeLoan?: string | number;
  };
  className?: string;
}

export function IncomeBreakdownChart({
  income,
  deductions,
  className = ''
}: IncomeBreakdownProps) {
  const salaryNum = Math.max(0, Number(income?.salary || 0));
  const interestNum = Math.max(0, Number(income?.interest || 0));
  const houseNum = Math.max(0, Number(income?.houseProperty || 0));
  const otherNum = Math.max(0, Number(income?.other || 0));

  const total80C = Math.min(150000, Number(deductions?.section80C || 0));
  const total80D = Math.max(0, Number(deductions?.section80D || 0));
  const totalLoan = Math.max(0, Number(deductions?.homeLoan || 0));
  const totalDeductions = total80C + total80D + totalLoan;

  const rawTotal = salaryNum + interestNum + houseNum + otherNum;

  // Fallback data if user has not yet entered any values
  const hasData = rawTotal > 0;
  const salaryVal = hasData ? salaryNum : 1284000;
  const interestVal = hasData ? interestNum : 24500;
  const otherVal = hasData ? otherNum : 12000;
  const deductionVal = hasData ? totalDeductions : 150000;

  const chartData = [
    { name: 'Salary', value: salaryVal, color: '#14b8a6', icon: Wallet },
    { name: 'Interest & Dividends', value: interestVal, color: '#3b82f6', icon: Sparkles },
    { name: 'Other Sources', value: otherVal, color: '#8b5cf6', icon: Building },
    { name: 'Tax Deductions (80C/80D)', value: deductionVal, color: '#f59e0b', icon: PiggyBank }
  ].filter(d => d.value > 0);

  const formatINR = (v: number) => '₹' + v.toLocaleString('en-IN');

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0];
      return (
        <div className="rounded-xl border bg-card/95 backdrop-blur-md p-3 shadow-lg text-xs space-y-1">
          <p className="font-bold text-foreground flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.payload.color }} />
            {item.name}
          </p>
          <p className="font-mono text-sm font-bold text-primary">{formatINR(item.value)}</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className={`rounded-2xl border bg-card p-3.5 sm:p-5 md:p-6 space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
            <Wallet size={16} className="text-primary" />
            Income & Deduction Breakdown
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Visual allocation of earnings and tax-saving deductions
          </p>
        </div>
        {!hasData && (
          <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold text-muted-foreground border">
            Sample breakdown
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr] items-center gap-4">
        {/* Donut Chart */}
        <div className="h-44 w-full relative flex items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                innerRadius={48}
                outerRadius={68}
                paddingAngle={4}
                dataKey="value"
                animationDuration={800}
              >
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
                ))}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-[10px] text-muted-foreground uppercase font-bold">Total</span>
            <span className="text-xs font-mono font-bold text-foreground">
              {formatINR(salaryVal + interestVal + otherVal)}
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="space-y-2 text-xs">
          {chartData.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.name} className="flex items-center justify-between gap-3 p-1.5 rounded-lg hover:bg-secondary/40 transition-colors">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="truncate text-muted-foreground text-[11px]">{item.name}</span>
                </div>
                <span className="font-mono text-xs font-bold text-foreground shrink-0">
                  {formatINR(item.value)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
