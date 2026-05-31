import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, ShieldCheck, Target, TrendingUp, AlertCircle, 
  HelpCircle, RefreshCw, Layers, ArrowUpRight, DollarSign,
  Briefcase, Medal, Landmark, Plus, Trash
} from 'lucide-react';
import { Expense, Subscription, STABLE_CURRENCIES } from '../types';

interface Milestone {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  category: string;
}

interface AIAdvisorProps {
  expenses: Expense[];
  subscriptions: Subscription[];
  monthlyBudget: number;
  baseCurrency: {
    code: string;
    name: string;
    symbol: string;
    rateToUSD: number;
  };
}

interface AdvisorData {
  overallWealthRating: string;
  savingsScore: number;
  advisoryParagraph: string;
  categoryBreakdownReview: string;
  actionItems: Array<{
    title: string;
    description: string;
    priority: string;
    potentialSavings: string;
  }>;
}

export default function AIAdvisor({ expenses, subscriptions, monthlyBudget, baseCurrency }: AIAdvisorProps) {
  const [loading, setLoading] = useState(false);
  const [advisorData, setAdvisorData] = useState<AdvisorData | null>(null);
  const [apiWarning, setApiWarning] = useState<string | null>(null);
  const [loadingStep, setLoadingStep] = useState(0);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Budget Simulation slider state
  const [simulatedBudget, setSimulatedBudget] = useState(monthlyBudget);

  // Milestones State
  const [milestones, setMilestones] = useState<Milestone[]>(() => {
    const cached = localStorage.getItem('cfg_wealth_milestones');
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        return [];
      }
    }
    // Seed standard premium sample milestones on first load
    return [
      {
        id: 'ms-1',
        name: 'Sovereign Emergency Reserve',
        targetAmount: 5000,
        currentAmount: 2200,
        targetDate: '2026-10-31',
        category: 'Wealth Safe'
      },
      {
        id: 'ms-2',
        name: 'Saint-Moritz Winter Retreat',
        targetAmount: 3500,
        currentAmount: 900,
        targetDate: '2026-12-24',
        category: 'Leisure & Exploration'
      }
    ];
  });

  // Milestone Add Form State
  const [showAddMilestone, setShowAddMilestone] = useState(false);
  const [newMsName, setNewMsName] = useState('');
  const [newMsTarget, setNewMsTarget] = useState('');
  const [newMsCurrent, setNewMsCurrent] = useState('');
  const [newMsDate, setNewMsDate] = useState('2026-12-31');

  // Trigger cache persist
  useEffect(() => {
    localStorage.setItem('cfg_wealth_milestones', JSON.stringify(milestones));
  }, [milestones]);

  const loadingTexts = [
    'Opening Aurelius Ledger Vault...',
    'Evaluating current category ratios...',
    'Performing multi-currency consolidation...',
    'Consulting modern portfolio guidelines...',
    'Finishing golden rating calibration...'
  ];

  // Fetch AI Advisor insights from server
  useEffect(() => {
    let active = true;
    const fetchInsights = async () => {
      setLoading(true);
      setLoadingStep(0);

      // Loading steps rotation effect
      const interval = setInterval(() => {
        setLoadingStep(prev => (prev < loadingTexts.length - 1 ? prev + 1 : prev));
      }, 900);

      try {
        const response = await fetch('/api/ai-insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            expenses,
            subscriptions,
            monthlyBudget,
            currencySymbol: baseCurrency.symbol,
            currencyCode: baseCurrency.code
          })
        });

        if (!response.ok) {
          throw new Error('Server returned unhandled response.');
        }

        const resJson = await response.json();
        if (active && resJson.success && resJson.data) {
          setAdvisorData(resJson.data);
          if (resJson.warning) {
            setApiWarning(resJson.warning);
          } else {
            setApiWarning(null);
          }
        }
      } catch (error) {
        console.error('AI insight retrieval fail:', error);
      } finally {
        clearInterval(interval);
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchInsights();

    return () => {
      active = false;
    };
  }, [expenses, subscriptions, monthlyBudget, baseCurrency, refreshTrigger]);

  const handleCreateMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMsName || !newMsTarget) return;

    const valTarget = parseFloat(newMsTarget);
    const valCurrent = parseFloat(newMsCurrent || '0');

    if (isNaN(valTarget) || valTarget <= 0) return;

    const newMs: Milestone = {
      id: 'ms-' + Date.now(),
      name: newMsName,
      targetAmount: valTarget,
      currentAmount: isNaN(valCurrent) ? 0 : valCurrent,
      targetDate: newMsDate,
      category: 'Target Asset'
    };

    setMilestones([newMs, ...milestones]);
    setNewMsName('');
    setNewMsTarget('');
    setNewMsCurrent('');
    setShowAddMilestone(false);
  };

  const handleRemoveMilestone = (id: string) => {
    setMilestones(milestones.filter(m => m.id !== id));
  };

  // Compute key forecast totals
  const totalExpenses = expenses.reduce((sum, e) => {
    const fromCurr = STABLE_CURRENCIES.find(curr => curr.code === e.currency) || STABLE_CURRENCIES[0];
    const usdEquivalent = e.amount / fromCurr.rateToUSD;
    return sum + (usdEquivalent * baseCurrency.rateToUSD);
  }, 0);

  const estimatedMonthlyEscrowOutflow = totalExpenses;
  const currentSavingsCapacity = Math.max(0, simulatedBudget - estimatedMonthlyEscrowOutflow);

  return (
    <div className="space-y-8" id="ai-wealth-studio">
      
      {/* Top Banner introducing the Advisory Studio */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-950 to-zinc-900 border border-zinc-800 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-md">
        <div className="space-y-2 max-w-xl">
          <div className="inline-flex items-center gap-2 bg-[#c5a059]/15 border border-[#c5a059]/35 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold text-[#c5a059] uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> High-End Wealth intelligence
          </div>
          <h2 className="text-2xl sm:text-3xl font-serif italic text-zinc-100 font-normal tracking-wide">
            Aurelius Advisory Studio
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">
            Consolidate your transaction records into actionable savings models, custom milestone projections, and real-time guidance directly powered by Aurelius Wealth Intelligence.
          </p>
        </div>

        <button
          onClick={() => setRefreshTrigger(p => p + 1)}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-[#c5a059]/40 hover:text-[#c5a059] text-zinc-300 font-mono text-xs rounded-xl transition-all duration-200 cursor-pointer disabled:opacity-50 select-none"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#c5a059]' : ''}`} />
          {loading ? 'Consulting Advisor...' : 'Recalibrate Insights'}
        </button>
      </div>

      {apiWarning && (
        <div className="bg-amber-950/20 border border-[#c5a059]/30 rounded-2xl p-5 flex gap-3.5 items-start text-xs text-[#ebd09b] font-mono leading-relaxed shadow-sm">
          <AlertCircle className="w-5 h-5 text-[#c5a059] shrink-0 mt-0.5" />
          <div className="space-y-1 font-sans">
            <span className="font-mono font-bold text-[#c5a059] tracking-wider block">SIMULATED ADVISORY ACTIVE</span>
            <p className="text-zinc-300 text-xs mt-0.5 leading-relaxed">
              The system API client reported that the environment Gemini API Key is disabled or restricted (e.g., Leaked Status 403). 
              Aurelius intelligence has seamlessly activated high-fidelity rule-based counseling algorithms to simulate your strategic wealth adjustments. 
              To run the live Gemini model, please enter a valid <strong className="text-[#c5a059] font-mono font-bold">GEMINI_API_KEY</strong> under the Settings panel.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Area (Col-span 8): Real-time AI advisory report & Budget Simulation */}
        <div className="lg:col-span-8 space-y-8">
          
          <AnimatePresence mode="wait">
            {loading ? (
              <motion.div
                key="loading-advisor"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-16 text-center flex flex-col items-center justify-center space-y-6 min-h-[400px]"
              >
                <div className="relative w-16 h-16">
                  {/* Glowing orbital layers */}
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-[#c5a059]/20 animate-spin" style={{ animationDuration: '6s' }} />
                  <div className="absolute inset-2 rounded-full border border-gradient-to-r from-[#c5a059] to-[#ebd09b] animate-pulse" />
                  <div className="absolute inset-4 rounded-full bg-zinc-950 flex items-center justify-center shadow-md">
                    <Sparkles className="w-5 h-5 text-[#c5a059]" />
                  </div>
                </div>
                <div className="space-y-2">
                  <h3 className="text-sm font-mono uppercase tracking-widest text-[#c5a059]">ANALYSIS IN PROGRESS</h3>
                  <p className="text-xs text-zinc-400 font-mono h-4 italic">
                    {loadingTexts[loadingStep]}
                  </p>
                </div>
              </motion.div>
            ) : advisorData ? (
              <motion.div
                key="advisor-report"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xs"
              >
                {/* Header card info */}
                <div className="p-6 sm:p-8 bg-zinc-950 border-b border-zinc-850 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono text-[#c5a059] uppercase tracking-widest">AURELIUS WEALTH RANK</span>
                    <h3 className="text-xl sm:text-2xl font-serif italic text-zinc-150 font-medium">
                      {advisorData.overallWealthRating}
                    </h3>
                  </div>

                  {/* Wealth score circle dial */}
                  <div className="flex items-center gap-3.5">
                    <div className="relative w-16 h-16 shrink-0">
                      <svg className="w-full h-full -rotate-95" viewBox="0 0 36 36">
                        <path
                          className="text-zinc-800"
                          strokeWidth="2.5"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                        <path
                          className="text-[#c5a059] transition-all duration-700 ease-out"
                          strokeDasharray={`${advisorData.savingsScore}, 100`}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          stroke="currentColor"
                          fill="none"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center font-mono text-[11px] font-bold text-zinc-100">
                        <span>{advisorData.savingsScore}%</span>
                        <span className="text-[7px] text-zinc-500 uppercase tracking-widest leading-none mt-0.5">SCORE</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-mono text-[#c5a559] uppercase">Portage Health</div>
                      <div className="text-xs text-zinc-400">Exemplary reserve storage potential.</div>
                    </div>
                  </div>
                </div>

                {/* Main insights narrative */}
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="space-y-3">
                    <h4 className="text-xs font-mono text-zinc-500 uppercase tracking-wider">Aurelius Counselor Review</h4>
                    <p className="text-sm text-zinc-300 leading-relaxed font-normal p-4 sm:p-5 bg-zinc-950/60 rounded-xl border border-zinc-850/60 font-sans italic">
                      &ldquo;{advisorData.advisoryParagraph}&rdquo;
                    </p>
                  </div>

                  {/* Hot Nodes Leak highlight */}
                  <div className="rounded-xl border border-zinc-850 bg-zinc-950 p-4.5 flex items-center gap-3">
                    <AlertCircle className="w-5 h-5 text-[#c5a059] shrink-0" />
                    <div>
                      <div className="text-[10px] font-mono text-[#c5a059] uppercase">CRITICAL PATH ANALYSIS</div>
                      <p className="text-xs text-zinc-300 mt-0.5 font-sans leading-relaxed">
                        {advisorData.categoryBreakdownReview}
                      </p>
                    </div>
                  </div>

                  {/* Suggested Strategic savings adjustments */}
                  <div className="space-y-4">
                    <h4 className="text-xs font-mono text-zinc-500 uppercase tracking-wider">LUXURY WEALTH STRATEGIC ADJUSTMENTS</h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {advisorData.actionItems.map((item, idx) => (
                        <div 
                          key={idx} 
                          className="bg-zinc-950/40 p-4 rounded-xl border border-zinc-850 hover:border-[#c5a059]/40 transition-all group flex flex-col justify-between space-y-4 shadow-sm"
                        >
                          <div className="space-y-1.5">
                            <div className="flex justify-between items-center">
                              <span className={`px-2 py-0.5 rounded text-[8px] font-mono uppercase font-bold tracking-widest ${
                                item.priority.toLowerCase() === 'high' 
                                  ? 'bg-red-950/30 text-red-400 border border-red-900/30' 
                                  : item.priority.toLowerCase() === 'medium'
                                  ? 'bg-amber-950/30 text-[#ebd09b] border border-[#c5a059]/20'
                                  : 'bg-zinc-900 text-zinc-400'
                              }`}>
                                {item.priority}
                              </span>
                              <span className="text-[10px] font-mono text-[#c5a059] font-bold">{item.potentialSavings}</span>
                            </div>
                            <h5 className="text-xs font-serif italic font-normal text-zinc-150 leading-snug">
                              {item.title}
                            </h5>
                            <p className="text-[10px] text-zinc-500 leading-normal line-clamp-3 group-hover:text-zinc-400 transition-colors">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Budget Calibration & Forecasting Simulation */}
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6 shadow-sm">
            <div>
              <h3 className="text-md font-serif italic text-zinc-100 flex items-center gap-2 font-normal tracking-wide">
                <TrendingUp className="text-[#c5a059] w-5 h-5" /> Wealth Projection Blueprint
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5">Move the allocation slider to simulate hypothetical monthly thresholds and view computed savings capacity.</p>
            </div>

            <div className="space-y-4 bg-zinc-950 p-5 rounded-xl border border-zinc-850">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <span className="text-xs font-mono text-zinc-450 uppercase tracking-widest">Simulated Monthly Income allocation:</span>
                <span className="text-md sm:text-lg font-mono font-bold text-zinc-100 flex items-center">
                  {baseCurrency.symbol}{simulatedBudget.toLocaleString()} <span className="text-[11px] text-zinc-500 font-normal ml-1">/{baseCurrency.code}</span>
                </span>
              </div>

              {/* Slider Input */}
              <input 
                type="range" 
                min={Math.max(500, Math.floor(totalExpenses / 100) * 100)} 
                max={Math.max(10000, monthlyBudget * 3)} 
                step="100"
                value={simulatedBudget}
                onChange={(e) => setSimulatedBudget(Number(e.target.value))}
                className="w-full h-1.5 bg-zinc-900 rounded-lg appearance-none cursor-pointer accent-[#c5a059]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-zinc-900 text-center font-mono">
                <div className="py-2.5 px-3 rounded-lg bg-zinc-900/60 border border-zinc-850/40">
                  <span className="text-[9px] text-zinc-500 uppercase block">Outflow Footprint</span>
                  <span className="text-xs font-semibold text-zinc-200 mt-1 block">
                    {baseCurrency.symbol}{totalExpenses.toFixed(0)}
                  </span>
                </div>
                <div className="py-2.5 px-3 rounded-lg bg-zinc-900/60 border border-zinc-850/40">
                  <span className="text-[9px] text-zinc-500 uppercase block">Monthly Storage Surplus</span>
                  <span className={`text-xs font-semibold mt-1 block ${currentSavingsCapacity > 0 ? 'text-[#c5a059]' : 'text-zinc-500'}`}>
                    {baseCurrency.symbol}{currentSavingsCapacity.toFixed(0)}
                  </span>
                </div>
                <div className="py-2.5 px-3 rounded-lg bg-zinc-900/60 border border-zinc-850/40">
                  <span className="text-[9px] text-zinc-500 uppercase block">Yearly Projected Reserves</span>
                  <span className={`text-xs font-semibold mt-1 block ${currentSavingsCapacity > 0 ? 'text-emerald-400 font-bold' : 'text-zinc-500'}`}>
                    {baseCurrency.symbol}{(currentSavingsCapacity * 12).toFixed(0)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-zinc-950/40 rounded-xl border border-zinc-850/50 flex items-center gap-2.5 text-[10px] text-zinc-500 font-mono">
              <ShieldCheck className="w-4 h-4 text-[#c5a059]" />
              <span>Calibrations computed relative to active expenditures ledger utilizing direct linear summation models.</span>
            </div>
          </div>

        </div>

        {/* Right Area (Col-span 4): Luxury Wealth Milestones Tracker */}
        <div className="lg:col-span-4 bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6 shadow-sm">
          
          <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div className="space-y-0.5">
              <h3 className="text-sm font-serif italic text-zinc-150 flex items-center gap-2 font-normal">
                <Target className="text-[#c5a059] w-4.5 h-4.5" /> Wealth Accumulations
              </h3>
              <p className="text-[10px] text-zinc-500 font-mono uppercase">Goal Progress System</p>
            </div>

            <button
              onClick={() => setShowAddMilestone(!showAddMilestone)}
              className="p-1 px-2.5 bg-zinc-950 border border-zinc-850 hover:border-[#c5a059]/40 hover:text-[#c5a059] rounded-lg text-xs font-mono flex items-center gap-1 cursor-pointer transition-colors text-zinc-400"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>

          <AnimatePresence>
            {showAddMilestone && (
              <motion.form
                onSubmit={handleCreateMilestone}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-3 p-4 bg-zinc-950 rounded-xl border border-zinc-850 overflow-hidden"
              >
                <div className="text-[10px] font-mono text-[#c5a059] uppercase tracking-wider mb-2">Establish New Milestone Asset</div>
                
                <input
                  type="text"
                  placeholder="Asset Objective (e.g. Zurich Savings)"
                  value={newMsName}
                  onChange={(e) => setNewMsName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-850 rounded-lg p-2 text-xs font-mono text-zinc-200 outline-hidden placeholder:text-zinc-600 focus:border-[#c5a059]/50"
                  required
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Target Amount"
                    value={newMsTarget}
                    onChange={(e) => setNewMsTarget(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-850 rounded-lg p-2 text-xs font-mono text-zinc-200 outline-hidden placeholder:text-zinc-600 focus:border-[#c5a059]/50"
                    required
                  />
                  <input
                    type="number"
                    placeholder="Initial Saved"
                    value={newMsCurrent}
                    onChange={(e) => setNewMsCurrent(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-850 rounded-lg p-2 text-xs font-mono text-zinc-200 outline-hidden placeholder:text-zinc-600 focus:border-[#c5a059]/50"
                  />
                </div>

                <input
                  type="date"
                  value={newMsDate}
                  onChange={(e) => setNewMsDate(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-850 rounded-lg p-2 text-xs font-mono text-zinc-200 outline-hidden focus:border-[#c5a059]/50"
                />

                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    className="w-full bg-[#c5a059] hover:bg-[#ebd09b] text-[#050505] py-2 rounded-lg text-xs font-semibold font-mono transition-colors cursor-pointer"
                  >
                    Confirm Asset
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddMilestone(false)}
                    className="w-full bg-zinc-900 hover:bg-zinc-850 text-zinc-400 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer border border-zinc-850"
                  >
                    Cancel
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* List of active targets */}
          <div className="space-y-4">
            {milestones.length === 0 ? (
              <div className="text-center py-8 text-xs font-mono text-zinc-600">
                No active goals established.
              </div>
            ) : (
              milestones.map((ms) => {
                const ratio = Math.min(100, Math.max(0, (ms.currentAmount / ms.targetAmount) * 100));
                
                // Days remaining estimation
                const diffMs = new Date(ms.targetDate).getTime() - Date.now();
                const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

                return (
                  <div key={ms.id} className="p-4 bg-zinc-950 rounded-xl border border-zinc-850/80 space-y-3 relative group">
                    <div className="flex justify-between items-start gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <span className="text-[8px] font-mono text-zinc-500 uppercase tracking-wider block">OBJECTIVE MILITARY TARGET</span>
                        <h4 className="text-xs font-semibold text-zinc-100 truncate pr-4" title={ms.name}>
                          {ms.name}
                        </h4>
                      </div>
                      <button
                        onClick={() => handleRemoveMilestone(ms.id)}
                        className="text-zinc-600 hover:text-red-400 p-1 rounded-sm cursor-pointer transition-colors opacity-0 group-hover:opacity-100 absolute top-2.5 right-2.5"
                        title="Delete Milestone"
                      >
                        <Trash className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Progress tracking information */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-[#c5a059] font-bold">
                          {baseCurrency.symbol}{ms.currentAmount.toLocaleString()}
                        </span>
                        <span className="text-zinc-500">
                          Target: {baseCurrency.symbol}{ms.targetAmount.toLocaleString()}
                        </span>
                      </div>
                      {/* Progress Bar Container */}
                      <div className="w-full h-1.5 bg-zinc-900 rounded-full overflow-hidden border border-zinc-850/40">
                        <div 
                          className="h-full bg-gradient-to-r from-[#c5a059] to-[#ebd09b] rounded-full transition-all duration-500"
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                    </div>

                    {/* Deadline remaining and status metrics */}
                    <div className="flex justify-between items-center text-[9px] font-mono text-zinc-500 pt-1 border-t border-zinc-900">
                      <span>{ratio.toFixed(0)}% ACCUMULATED</span>
                      <span className={daysLeft > 0 ? 'text-zinc-400' : 'text-red-400'}>
                        {daysLeft > 0 ? `${daysLeft} DAYS LEFT` : 'TARGET DATE PASSED'}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

      </div>

    </div>
  );
}
