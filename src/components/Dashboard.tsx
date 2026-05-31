import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { 
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  BarChart, Bar, Cell, PieChart, Pie, Legend
} from 'recharts';
import { Expense, Currency, STABLE_CURRENCIES, DEFAULT_CATEGORIES } from '../types';
import { 
  DollarSign, TrendingUp, ArrowDownRight, ArrowUpRight, 
  PieChartIcon, BarChart2, Calendar, Wallet, AlertCircle,
  ChevronLeft, ChevronRight, Info
} from 'lucide-react';

interface DashboardProps {
  expenses: Expense[];
  baseCurrency: Currency;
  onBaseCurrencyChange: (currency: Currency) => void;
  monthlyBudget: number;
}

export default function Dashboard({ 
  expenses, 
  baseCurrency, 
  onBaseCurrencyChange, 
  monthlyBudget 
}: DashboardProps) {
  const [activeChart, setActiveChart] = useState<'category' | 'trends'>('category');

  // Heatmap state initialized to May 2026 as the active viewing month containing the seeded sample data
  const [heatmapDate, setHeatmapDate] = useState<Date>(() => new Date(2026, 4, 30)); // 4 corresponds to May in JS
  const [selectedHeatmapDay, setSelectedHeatmapDay] = useState<number | null>(null);

  const targetYear = heatmapDate.getFullYear();
  const targetMonth = heatmapDate.getMonth();

  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfWeek = (year: number, month: number) => new Date(year, month, 1).getDay();

  const daysInMonth = getDaysInMonth(targetYear, targetMonth);
  const startDayOfWeek = getFirstDayOfWeek(targetYear, targetMonth);

  // Map expenses specifically for this year/month combination
  const dailyExpensesMap = useMemo(() => {
    const rawMap: Record<number, Expense[]> = {};
    expenses.forEach(e => {
      const parts = e.date.split('-');
      if (parts.length === 3) {
        const eYear = Number(parts[0]);
        const eMonth = Number(parts[1]) - 1; // 0-indexed month
        const eDay = Number(parts[2]);
        if (eYear === targetYear && eMonth === targetMonth) {
          if (!rawMap[eDay]) {
            rawMap[eDay] = [];
          }
          rawMap[eDay].push(e);
        }
      }
    });
    return rawMap;
  }, [expenses, targetYear, targetMonth]);

  const handlePrevMonth = () => {
    setSelectedHeatmapDay(null);
    setHeatmapDate(prev => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() - 1);
      return d;
    });
  };

  const handleNextMonth = () => {
    setSelectedHeatmapDay(null);
    setHeatmapDate(prev => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + 1);
      return d;
    });
  };

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Convert an expense amount into base currency
  const getConvertedAmount = useMemo(() => {
    return (amount: number, fromCurrencyCode: string): number => {
      const fromCurr = STABLE_CURRENCIES.find(c => c.code === fromCurrencyCode) || STABLE_CURRENCIES[0];
      // Convert to USD first
      const amountInUSD = amount / fromCurr.rateToUSD;
      // Convert USD to baseCurrency
      return amountInUSD * baseCurrency.rateToUSD;
    };
  }, [baseCurrency]);

  // General Metric Calculations
  const metrics = useMemo(() => {
    let totalSpent = 0;
    let bankSyncedTotal = 0;
    let manualTotal = 0;
    const today = new Date();
    const currentMonthStr = today.toISOString().slice(0, 7); // "YYYY-MM"

    expenses.forEach(e => {
      const convertedValue = getConvertedAmount(e.amount, e.currency);
      totalSpent += convertedValue;
      if (e.isSyncedBank) {
        bankSyncedTotal += convertedValue;
      } else {
        manualTotal += convertedValue;
      }
    });

    // Calculate current month's spending
    const monthlySpent = expenses
      .filter(e => e.date.startsWith(currentMonthStr))
      .reduce((sum, e) => sum + getConvertedAmount(e.amount, e.currency), 0);

    const budgetStatusPercentage = monthlyBudget > 0 ? (monthlySpent / monthlyBudget) * 100 : 0;

    return {
      totalSpent,
      bankSyncedTotal,
      manualTotal,
      monthlySpent,
      budgetStatusPercentage,
      currencySymbol: baseCurrency.symbol,
      currencyCode: baseCurrency.code
    };
  }, [expenses, baseCurrency, getConvertedAmount, monthlyBudget]);

  // Aggregate spending by category
  const categoryChartData = useMemo(() => {
    const rawMap: Record<string, number> = {};
    expenses.forEach(e => {
      const amt = getConvertedAmount(e.amount, e.currency);
      rawMap[e.category] = (rawMap[e.category] || 0) + amt;
    });

    const colors = [
      '#c5a059', // gold accent
      '#ebd09b', // light elegant gold
      '#a38144', // heavy brass gold
      '#e2c184', // warm cream gold
      '#856c38', // bronze
      '#262626', // dark slate
      '#3f3f46', // zinc intermediate
      '#10b981', // positive green
      '#ef4444', // negative red
      '#52525b'  // zinc light
    ];

    return Object.entries(rawMap).map(([title, val], idx) => ({
      name: title,
      value: Math.round(val * 100) / 100,
      color: colors[idx % colors.length]
    })).sort((a, b) => b.value - a.value);
  }, [expenses, getConvertedAmount]);

  // Aggregate spending trends (daily/monthly chronological)
  const trendsChartData = useMemo(() => {
    const rawMap: Record<string, number> = {};
    expenses.forEach(e => {
      const amt = getConvertedAmount(e.amount, e.currency);
      // Group by Date
      rawMap[e.date] = (rawMap[e.date] || 0) + amt;
    });

    return Object.entries(rawMap)
      .map(([dateString, val]) => ({
        date: dateString,
        amount: Math.round(val * 100) / 100
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10); // Show last 10 record days
  }, [expenses, getConvertedAmount]);

  return (
    <div className="space-y-6">
      {/* Dynamic Header & currency adjustment controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-zinc-900 border border-zinc-800 p-5 rounded-2xl shadow-sm gold-glow">
        <div>
          <h2 id="summary-title" className="text-xl sm:text-2xl font-serif italic font-normal text-zinc-100 flex items-center gap-2 tracking-wide">
            <TrendingUp className="text-[#c5a059] w-5.5 h-5.5 animate-pulse" /> Analytical Dashboard
          </h2>
          <p className="text-xs text-zinc-400 mt-1 uppercase tracking-widest font-mono">Consolidated liquidity, cashflow indices & performance metrics</p>
        </div>
        
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-400 font-mono">BASE CURRENCY:</span>
          <select 
            id="base-currency-select"
            value={baseCurrency.code} 
            onChange={(e) => {
              const selected = STABLE_CURRENCIES.find(c => c.code === e.target.value);
              if (selected) onBaseCurrencyChange(selected);
            }}
            className="bg-zinc-950 border border-zinc-700 text-zinc-100 px-3 py-1.5 rounded-lg text-sm font-mono focus:outline-none focus:border-emerald-500"
          >
            {STABLE_CURRENCIES.map(curr => (
              <option key={curr.code} value={curr.code}>{curr.code} ({curr.symbol})</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Total Spent */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl flex items-center justify-between shadow-xs relative overflow-hidden group"
          id="stat-card-total-spent"
        >
          <div className="space-y-2">
            <span className="text-xs font-mono text-zinc-400 tracking-wider">TOTAL EXPENDITURE</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-3xl font-bold text-zinc-100 font-sans tracking-tight">
                {metrics.currencySymbol}{metrics.totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
              <span className="text-xs font-mono text-zinc-500">{metrics.currencyCode}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <span className="bg-emerald-950 text-emerald-400 font-mono px-2 py-0.5 rounded flex items-center font-bold">
                <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> Normal
              </span>
              <span>All recorded files</span>
            </div>
          </div>
          <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-zinc-400 group-hover:text-emerald-500 transition-colors">
            <DollarSign className="w-6 h-6" />
          </div>
        </motion.div>

        {/* Card 2: Current Mth Spending vs Budget */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
          className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl flex flex-col justify-between shadow-xs relative overflow-hidden group"
          id="stat-card-monthly-budget"
        >
          <div className="flex items-center justify-between w-full">
            <div className="space-y-1">
              <span className="text-xs font-mono text-zinc-400 tracking-wider">MONTHLY EXPENDITURE</span>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-zinc-100 tracking-tight">
                  {metrics.currencySymbol}{metrics.monthlySpent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs font-mono text-zinc-500">/ {metrics.currencySymbol}{monthlyBudget}</span>
              </div>
            </div>
            <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800 text-zinc-400 group-hover:text-amber-500 transition-colors">
              <Wallet className="w-6 h-6" />
            </div>
          </div>
          
          <div className="mt-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono text-zinc-450">
              <span>Monthly Budget Burn</span>
              <span className={metrics.budgetStatusPercentage > 100 ? 'text-red-400 font-bold' : metrics.budgetStatusPercentage > 85 ? 'text-amber-400 font-bold' : 'text-emerald-400'}>
                {metrics.budgetStatusPercentage.toFixed(1)}% Used
              </span>
            </div>
            <div className="w-full bg-zinc-950 h-2 rounded-full overflow-hidden border border-zinc-800">
              <div 
                className={`h-full rounded-full transition-all duration-500 ${
                  metrics.budgetStatusPercentage > 100 ? 'bg-red-500' : metrics.budgetStatusPercentage > 80 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(metrics.budgetStatusPercentage, 100)}%` }}
              />
            </div>
          </div>
        </motion.div>

        {/* Card 3: Bank Sync vs Manual entries */}
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl flex items-center justify-between shadow-xs relative overflow-hidden group"
          id="stat-card-bank-sync-status"
        >
          <div className="space-y-2 w-full">
            <span className="text-xs font-mono text-zinc-400 tracking-wider">SYNC SOURCE INDEX</span>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-zinc-950 p-2 rounded-xl border border-zinc-800">
                <p className="text-zinc-550 font-mono">BANK SYNC</p>
                <p className="text-sm font-semibold text-zinc-100 font-mono">
                  {metrics.currencySymbol}{Math.round(metrics.bankSyncedTotal).toLocaleString()}
                </p>
              </div>
              <div className="bg-zinc-950 p-2 rounded-xl border border-zinc-800">
                <p className="text-zinc-550 font-mono">MANUAL/OCR</p>
                <p className="text-sm font-semibold text-zinc-100 font-mono">
                  {metrics.currencySymbol}{Math.round(metrics.manualTotal).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Main Charts Component block */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xs">
        {/* Toggle headers */}
        <div className="flex border-b border-zinc-800 bg-zinc-950 px-6 py-4 items-center justify-between">
          <div className="flex gap-2">
            <button 
              id="chart-tab-category"
              onClick={() => setActiveChart('category')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeChart === 'category' 
                ? 'bg-zinc-900 border border-zinc-800 text-emerald-400 shadow-xs' 
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/50'
              }`}
            >
              <span className="flex items-center gap-1.5"><PieChartIcon className="w-4 h-4" /> Categorized Sectors</span>
            </button>
            <button 
              id="chart-tab-trends"
              onClick={() => setActiveChart('trends')}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeChart === 'trends' 
                ? 'bg-zinc-900 border border-zinc-800 text-emerald-400 shadow-xs' 
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/50'
              }`}
            >
              <span className="flex items-center gap-1.5"><BarChart2 className="w-4 h-4" /> Chronological Trends</span>
            </button>
          </div>
          <span className="text-xs font-mono text-zinc-500 uppercase">{activeChart} viz</span>
        </div>

        {/* Charts plot window */}
        <div className="p-6">
          {expenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center" id="empty-chart-alert">
              <AlertCircle className="w-12 h-12 text-zinc-650 stroke-[1.5]" />
              <h3 className="text-md font-semibold text-zinc-300 mt-4">Insufficient Data Available</h3>
              <p className="text-xs text-zinc-500 max-w-xs mt-1">Please insert manual expenses, sync bank, or capture a receipt to populate data visualisations.</p>
            </div>
          ) : (
            <div className="h-72 w-full">
              {activeChart === 'category' ? (
                categoryChartData.length === 0 ? (
                  <p className="text-center text-zinc-500 text-sm font-mono pt-20">Gathering statistics...</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryChartData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
                      <XAxis dataKey="name" stroke="#71717a" fontSize={11} tickLine={false} />
                      <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${metrics.currencySymbol}${v}`} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px' }}
                        labelClassName="text-zinc-400 font-mono text-xs"
                        formatter={(val) => [`${metrics.currencySymbol}${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 'Amount']}
                      />
                      <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                        {categoryChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )
              ) : (
                trendsChartData.length === 0 ? (
                  <p className="text-center text-zinc-500 text-sm font-mono pt-20">Analyzing trends...</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendsChartData} margin={{ top: 10, right: 30, left: 10, bottom: 5 }}>
                      <defs>
                        <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#c5a059" stopOpacity={0.35}/>
                          <stop offset="95%" stopColor="#c5a059" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="date" stroke="#71717a" fontSize={11} tickLine={false} />
                      <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} tickFormatter={(v) => `${metrics.currencySymbol}${v}`} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#111111', borderColor: '#262626', borderRadius: '12px' }}
                        labelClassName="text-zinc-400 font-mono text-xs"
                        formatter={(val) => [`${metrics.currencySymbol}${Number(val).toLocaleString(undefined, { minimumFractionDigits: 2 })}`, 'Total Spent']}
                      />
                      <Area type="monotone" dataKey="amount" stroke="#c5a059" strokeWidth={2.5} fillOpacity={1} fill="url(#colorAmount)" />
                    </AreaChart>
                  </ResponsiveContainer>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Monthly Calendar-based Heatmap Section */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xs" id="heatmap-analytics">
        <div className="flex flex-col sm:flex-row border-b border-zinc-800 bg-zinc-950 px-6 py-4 items-start sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-md font-serif italic text-zinc-100 flex items-center gap-2 font-normal tracking-wide">
              <Calendar className="text-[#c5a059] w-5 h-5" /> Spending Density Heatmap
            </h3>
            <p className="text-xs text-zinc-400 mt-0.5">Visually track daily transaction frequency and intensity patterns across the month.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg border border-zinc-800 hover:border-[#c5a059]/40 hover:text-[#c5a059] bg-zinc-900 text-zinc-400 transition-colors cursor-pointer"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono font-medium text-zinc-200 uppercase tracking-widest min-w-[125px] text-center">
              {monthNames[targetMonth]} {targetYear}
            </span>
            <button
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg border border-zinc-800 hover:border-[#c5a059]/40 hover:text-[#c5a059] bg-zinc-900 text-zinc-400 transition-colors cursor-pointer"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Left Column: Calendar Interface */}
            <div className="lg:col-span-8 space-y-4">
              {/* Weekdays indicator labels */}
              <div className="grid grid-cols-7 gap-1.5 text-center border-b border-zinc-800/60 pb-2">
                {weekdayNames.map(day => (
                  <span key={day} className="text-[10px] sm:text-[11px] font-mono text-zinc-500 uppercase tracking-wider font-semibold">
                    {day}
                  </span>
                ))}
              </div>

              {/* Day cells grid */}
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2.5">
                {/* Blank fillers for offset start offsets */}
                {Array.from({ length: startDayOfWeek }).map((_, index) => (
                  <div key={`empty-${index}`} className="aspect-square bg-transparent rounded-xl border border-transparent" />
                ))}

                {/* Actual day grid builders */}
                {Array.from({ length: daysInMonth }).map((_, index) => {
                  const dayNum = index + 1;
                  const dayExpenses = dailyExpensesMap[dayNum] || [];
                  const count = dayExpenses.length;
                  const totalCost = dayExpenses.reduce((sum, e) => sum + getConvertedAmount(e.amount, e.currency), 0);
                  const isSelected = selectedHeatmapDay === dayNum;

                  // Define exact aesthetic color gradients and highlights matching "Sophisticated Dark" spec
                  let cellBg = "bg-zinc-950/40 hover:bg-zinc-850/30 border border-zinc-850/60 text-zinc-400 hover:text-zinc-200";
                  
                  if (count === 1) {
                    cellBg = "bg-[#c5a059]/10 border border-[#c5a059]/20 text-[#ebd09b] hover:border-[#c5a059]/40";
                  } else if (count === 2) {
                    cellBg = "bg-[#c5a059]/25 border border-[#c5a059]/35 text-[#ebd09b] hover:border-[#c5a059]/60";
                  } else if (count === 3) {
                    cellBg = "bg-[#c5a059]/45 border border-[#c5a059]/50 text-white hover:border-[#c5a059]";
                  } else if (count >= 4) {
                    cellBg = "bg-[#c5a059] border border-[#ebd09b]/60 text-zinc-950 font-bold hover:bg-[#ebd09b] shadow-[0_0_8px_rgba(197,160,89,0.25)]";
                  }

                  return (
                    <motion.button
                      key={`day-${dayNum}`}
                      onClick={() => setSelectedHeatmapDay(dayNum === selectedHeatmapDay ? null : dayNum)}
                      whileHover={{ scale: 1.1, zIndex: 10 }}
                      transition={{ type: 'spring', stiffness: 450, damping: 25 }}
                      className={`relative aspect-square rounded-xl flex flex-col items-center justify-between p-1.5 sm:p-2 transition-colors duration-200 cursor-pointer group ${cellBg} ${
                        isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#050505]' : ''
                      }`}
                    >
                      {/* Day Number */}
                      <span className="text-xs sm:text-sm font-mono self-start font-medium select-none">
                        {dayNum}
                      </span>

                      {/* Spend Tooltip Overlay */}
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 bg-[#111111] border border-[#c5a059]/40 rounded-xl p-3 shadow-2xl pointer-events-none opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-200 z-50 text-left gold-glow">
                        <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">
                          {monthNames[targetMonth]} {dayNum}, {targetYear}
                        </div>
                        <div className="text-xs font-serif italic text-zinc-350 font-normal mt-1">
                          {count === 0 ? 'No Ledger Items' : `${count} ${count === 1 ? 'Transaction' : 'Transactions'}`}
                        </div>
                        <div className="text-sm font-bold text-[#c5a059] mt-0.5">
                          {metrics.currencySymbol}{totalCost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        {/* Caret pointing downwards */}
                        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#c5a059]/40" />
                        <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#111111] mt-[-1px]" />
                      </div>

                      {/* Micro interaction or miniature summary */}
                      {count > 0 && (
                        <div className="w-full flex justify-between items-center text-[9px] font-mono mt-1 opacity-90 group-hover:opacity-100">
                          {/* Frequency Indicator count */}
                          <span className={`px-1 rounded-sm text-[8px] sm:text-[9px] font-bold ${
                            count >= 4 ? 'bg-zinc-950 text-[#c5a059]' : 'text-[#c5a059]'
                          }`}>
                            {count}x
                          </span>
                          
                          {/* Cost representation thumbnail on medium size screens */}
                          <span className="hidden sm:inline font-semibold">
                            {metrics.currencySymbol}{Math.round(totalCost)}
                          </span>
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {/* Legend & Color Code Keys */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-zinc-800/40 text-[10px] font-mono text-zinc-500">
                <div className="flex items-center gap-2">
                  <span className="uppercase tracking-wider">Frequency Keys:</span>
                  <div className="flex items-center gap-1.5">
                    <div className="w-3.5 h-3.5 rounded-sm bg-zinc-950/40 border border-zinc-850/60" title="0 transactions" />
                    <span className="mr-1">0</span>
                    <div className="w-3.5 h-3.5 rounded-sm bg-[#c5a059]/10 border border-[#c5a059]/20" title="1 transaction" />
                    <span className="mr-1">1</span>
                    <div className="w-3.5 h-3.5 rounded-sm bg-[#c5a059]/25 border border-[#c5a059]/35" title="2 transactions" />
                    <span className="mr-1">2</span>
                    <div className="w-3.5 h-3.5 rounded-sm bg-[#c5a059]/45 border border-[#c5a059]/50" title="3 transactions" />
                    <span className="mr-1">3</span>
                    <div className="w-3.5 h-3.5 rounded-sm bg-[#c5a059] border border-[#ebd09b]" title="4+ transactions" />
                    <span>4+ txn</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-zinc-400">
                  <Info className="w-3.5 h-3.5 text-[#c5a059]" />
                  <span>Click an active date cell to isolate daily details.</span>
                </div>
              </div>
            </div>

            {/* Right Column: Dynamic Inspected Details Display */}
            <div className="lg:col-span-4 bg-zinc-950 p-5 rounded-2xl border border-zinc-850 flex flex-col justify-between min-h-[280px]">
              {selectedHeatmapDay === null ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 my-auto">
                  <Calendar className="w-8 h-8 text-zinc-700 mb-3" />
                  <p className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Select a Timestamp</p>
                  <p className="text-xs text-zinc-400 mt-1.5 max-w-[210px] leading-relaxed">
                    Click any highlighted calendar block to preview verified transactional data and segment logs immediately.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="border-b border-zinc-800 pb-3 flex justify-between items-start">
                    <div>
                      <h4 className="text-[10px] font-mono text-[#c5a059] uppercase tracking-wider">AUDIT COMPLIANCE REPORT</h4>
                      <h5 className="text-sm font-serif italic text-zinc-100 font-normal mt-0.5">
                        {monthNames[targetMonth]} {selectedHeatmapDay}, {targetYear}
                      </h5>
                    </div>
                    <button
                      onClick={() => setSelectedHeatmapDay(null)}
                      className="text-[9px] font-mono text-zinc-500 hover:text-zinc-350 underline cursor-pointer"
                    >
                      RESET
                    </button>
                  </div>

                  <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                    {(dailyExpensesMap[selectedHeatmapDay] || []).length === 0 ? (
                      <p className="text-xs font-mono text-zinc-500 py-6 text-center">
                        No transactions found for this day.
                      </p>
                    ) : (
                      (dailyExpensesMap[selectedHeatmapDay] || []).map((exp) => {
                        const localValue = getConvertedAmount(exp.amount, exp.currency);
                        const origSymbol = STABLE_CURRENCIES.find(c => c.code === exp.currency)?.symbol || '';
                        return (
                          <div 
                            key={exp.id} 
                            className="p-3 rounded-xl bg-zinc-900 border border-zinc-850 hover:border-zinc-800 transition-colors flex flex-col space-y-1"
                          >
                            <div className="flex justify-between items-start">
                              <span className="text-xs font-bold text-zinc-100 truncate max-w-[140px]" title={exp.merchant}>
                                {exp.merchant}
                              </span>
                              <span className="text-xs font-mono font-bold text-zinc-200">
                                {metrics.currencySymbol}{localValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-[10px] text-zinc-400">
                              <span className="font-mono bg-zinc-950 px-1.5 py-0.5 rounded border border-zinc-850 text-[8px] uppercase">
                                {exp.category}
                              </span>
                              {exp.currency !== metrics.currencyCode && (
                                <span className="text-zinc-500 font-mono text-[9px]">
                                  Orig: {origSymbol}{exp.amount} {exp.currency}
                                </span>
                              )}
                            </div>
                            {exp.description && (
                              <p className="text-[9px] text-zinc-500 mt-1 italic line-clamp-2">
                                &ldquo;{exp.description}&rdquo;
                              </p>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Daily total summary indicator */}
                  {(dailyExpensesMap[selectedHeatmapDay] || []).length > 0 && (
                    <div className="pt-3 border-t border-zinc-800 flex justify-between items-center text-xs font-mono">
                      <span className="text-zinc-500">DAILY TOTAL SPENT:</span>
                      <span className="text-sm font-bold text-[#c5a059]">
                        {metrics.currencySymbol}
                        {(dailyExpensesMap[selectedHeatmapDay] || []).reduce((sum, e) => sum + getConvertedAmount(e.amount, e.currency), 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3 mt-4 bg-zinc-900/40 border border-[#c5a059]/10 rounded-xl text-center text-[10px] text-zinc-500 font-mono">
                Consolidation Rate: {baseCurrency.code} Pool
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
