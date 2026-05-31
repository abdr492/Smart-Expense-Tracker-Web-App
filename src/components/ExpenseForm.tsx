import React, { useState, useEffect } from 'react';
import { Expense, Currency, STABLE_CURRENCIES } from '../types';
import { 
  Plus, Settings, Tag, Calendar, Banknote, 
  MapPin, AlignLeft, Bookmark, Check, ShieldAlert 
} from 'lucide-react';

interface ExpenseFormProps {
  onAddExpense: (expense: Expense) => void;
  categories: string[];
  onAddCategory: (category: string) => void;
  initialData: Partial<Expense> | null;
  onClearInitialData: () => void;
  baseCurrencyCode: string;
}

export default function ExpenseForm({ 
  onAddExpense, 
  categories, 
  onAddCategory,
  initialData,
  onClearInitialData,
  baseCurrencyCode
}: ExpenseFormProps) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [category, setCategory] = useState('Food & Dining');
  const [merchant, setMerchant] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));

  const [newCategoryName, setNewCategoryName] = useState('');
  const [showConfig, setShowConfig] = useState(false);

  // Parse scanned or synced payloads automatically when fed from scanner/bank component
  useEffect(() => {
    if (initialData) {
      if (initialData.amount) setAmount(String(initialData.amount));
      if (initialData.currency) setCurrency(initialData.currency);
      if (initialData.category) {
        // Automatically adopt or verify category
        setCategory(initialData.category);
      }
      if (initialData.merchant) setMerchant(initialData.merchant);
      if (initialData.description) setDescription(initialData.description);
      if (initialData.date) setDate(initialData.date);
    }
  }, [initialData]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !merchant || !date) return;

    const newExpense: Expense = {
      id: `exp_${Date.now()}`,
      amount: parseFloat(amount),
      currency,
      category,
      merchant,
      description: description || `Transaction at ${merchant}`,
      date,
      isSyncedBank: initialData?.isSyncedBank || false,
      bankName: initialData?.bankName || undefined
    };

    onAddExpense(newExpense);

    // Clear Form inputs
    setAmount('');
    setMerchant('');
    setDescription('');
    setDate(new Date().toISOString().slice(0, 10));
    onClearInitialData();
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    onAddCategory(newCategoryName.trim());
    setCategory(newCategoryName.trim());
    setNewCategoryName('');
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl shadow-sm space-y-5">
      <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
        <div>
          <h3 id="form-title" className="text-lg font-serif italic text-zinc-100 flex items-center gap-2 font-normal tracking-wide">
            <Banknote className="text-emerald-500 w-5 h-5" /> Manual Transactions
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">Input your daily cash flows or review scanned invoice details here.</p>
        </div>
        <button 
          onClick={() => setShowConfig(!showConfig)}
          className="p-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-400 hover:text-emerald-400 transition-colors"
          title="Configure Categories"
        >
          <Settings className="w-4 h-4 animate-spin-slow" />
        </button>
      </div>

      {initialData && (
        <div className="p-3 bg-emerald-950/20 border border-emerald-900/55 rounded-xl text-xs text-emerald-400 flex items-center justify-between font-mono" id="import-buffer-indicator">
          <span>Loaded details from: <strong className="text-zinc-100">{initialData.merchant}</strong></span>
          <button 
            type="button" 
            onClick={onClearInitialData}
            className="text-[10px] text-zinc-500 hover:text-red-400 underline"
          >
            Clear Loaded Data
          </button>
        </div>
      )}

      {/* Main Expense entry Form */}
      <form onSubmit={handleSubmit} className="space-y-4" id="expense-builder-form">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-zinc-400 uppercase">Amount</label>
            <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-lg px-3">
              <span className="text-zinc-500 text-xs font-mono">$</span>
              <input 
                type="number" 
                step="0.01" 
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="bg-transparent text-zinc-100 font-mono text-sm py-2.5 w-full pl-1 outline-hidden"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono text-zinc-400 uppercase">Currency</label>
            <select 
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-850 rounded-lg py-3 px-3 text-xs text-zinc-300 font-mono focus:outline-none focus:border-emerald-500"
            >
              {STABLE_CURRENCIES.map(curr => (
                <option key={curr.code} value={curr.code}>{curr.code} ({curr.symbol})</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-[10px] font-mono text-zinc-400 uppercase">Merchant / Business</label>
            <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-lg px-3">
              <MapPin className="w-4 h-4 text-zinc-500 mr-2 shrink-0" />
              <input 
                type="text" 
                required
                placeholder="e.g. Target, Uber, Rent"
                value={merchant}
                onChange={(e) => setMerchant(e.target.value)}
                className="bg-transparent text-zinc-200 text-xs py-2.5 w-full outline-hidden"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-mono text-zinc-400 uppercase">Transaction Category</label>
            <select 
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-850 rounded-lg py-3 px-3 text-xs text-zinc-300 focus:outline-none focus:border-emerald-500"
            >
              {categories.map((cat, idx) => (
                <option key={idx} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-mono text-zinc-400 uppercase">Calendar Date</label>
          <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-lg px-3">
            <Calendar className="w-4 h-4 text-zinc-500 mr-2" />
            <input 
              type="date" 
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="bg-transparent text-zinc-200 text-xs py-2.5 w-full outline-hidden font-mono"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-mono text-zinc-400 uppercase">Description Notes (Optional)</label>
          <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-lg px-3">
            <AlignLeft className="w-4 h-4 text-zinc-500 mr-2 shrink-0" />
            <input 
              type="text" 
              placeholder="Internal office lunch meeting, grocery run..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="bg-transparent text-zinc-200 text-xs py-2.5 w-full outline-hidden"
            />
          </div>
        </div>

        <button 
          type="submit"
          className="w-full bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-xs py-3 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
        >
          Add Expense <Plus className="w-4 h-4" />
        </button>
      </form>

      {/* Expandable inline settings for categories */}
      {showConfig && (
        <div className="bg-zinc-950 border border-zinc-850/80 p-4 rounded-xl space-y-4" id="custom-cat-drawer">
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-zinc-300">
            <Tag className="w-4 h-4 text-emerald-400" /> Custom Categories Builder
          </div>

          <form onSubmit={handleCreateCategory} className="flex gap-2">
            <input 
              type="text" 
              required
              placeholder="e.g. Travel Business"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 rounded-lg text-xs py-2 px-3 text-zinc-100 placeholder-zinc-550 focus:outline"
            />
            <button 
              type="submit"
              className="bg-zinc-900 hover:bg-zinc-820 hover:text-emerald-400 border border-zinc-800 text-zinc-300 font-mono text-[10px] px-3 rounded-lg flex items-center gap-1 shrink-0"
              id="btn-add-custom-category"
            >
              Add Sector <Check className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat, i) => (
              <span key={i} className="text-[10px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-300 px-2.5 py-1 rounded-md">
                {cat}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
