import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import { Expense, Subscription, UserProfile, Currency, STABLE_CURRENCIES, DEFAULT_CATEGORIES } from './types';
import { 
  getAuthInstance, isFirebaseEnabled, loginWithGoogle, signOutUser, 
  loadUserProfile, saveUserProfile, loadExpenses, saveExpense, removeExpense, 
  loadSubscriptions, saveSubscription, removeSubscription, syncOfflineDataToCloud 
} from './lib/firebaseStore';
import Dashboard from './components/Dashboard';
import ReceiptScanner from './components/ReceiptScanner';
import BankSync from './components/BankSync';
import SubscriptionAlerts from './components/SubscriptionAlerts';
import ExpenseForm from './components/ExpenseForm';
import AIAdvisor from './components/AIAdvisor';
import { 
  LogOut, LogIn, CloudLightning, ShieldAlert, Sparkles, 
  Search, SlidersHorizontal, Download, Trash2, CheckCircle2, ChevronRight, Bookmark,
  LayoutDashboard, ReceiptText, Camera, CreditCard, BellRing
} from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(isFirebaseEnabled);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<string | null>(null);

  // Active tab state for Aurelius Finance sections
  const [activeTab, setActiveTab] = useState<'analytics' | 'ledger' | 'scanner' | 'banking' | 'subscriptions' | 'ai-advisor'>('analytics');

  // Core Finance state
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [profile, setProfile] = useState<UserProfile>({
    userId: 'guest',
    email: '',
    currency: 'USD',
    customCategories: DEFAULT_CATEGORIES
  });

  const [monthlyBudget, setMonthlyBudget] = useState(() => {
    const cached = localStorage.getItem('cfg_monthly_budget');
    return cached ? parseFloat(cached) : 2000;
  });

  // UI Search / filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Scanner communication buffer
  const [importedScannerBuffer, setImportedScannerBuffer] = useState<Partial<Expense> | null>(null);

  // Derive target user UID for database operations
  const activeUid = user?.uid || 'guest';

  // Auth observer
  useEffect(() => {
    if (isFirebaseEnabled) {
      const activeAuth = getAuthInstance();
      if (activeAuth) {
        const unsubscribe = activeAuth.onAuthStateChanged((u: any) => {
          setUser(u);
          setIsAuthLoading(false);
        });
        return () => unsubscribe();
      }
    }
    setIsAuthLoading(false);
  }, []);

  // Hydrate data when user switching occurs (e.g. login/logout or guest launch)
  useEffect(() => {
    async function hydrateFinanceRecords() {
      const activeProfile = await loadUserProfile(activeUid);
      
      // Ensure default categories exist if profile customCategories is empty
      if (!activeProfile.customCategories || activeProfile.customCategories.length === 0) {
        activeProfile.customCategories = DEFAULT_CATEGORIES;
      }
      setProfile(activeProfile);

      const loadedExpenses = await loadExpenses(activeUid);
      setExpenses(loadedExpenses);

      const loadedSubs = await loadSubscriptions(activeUid);
      setSubscriptions(loadedSubs);
    }
    hydrateFinanceRecords();
  }, [activeUid]);

  // Set default exchange rate conversions on hand
  const getConvertedAmount = useMemo(() => {
    const currentBase = STABLE_CURRENCIES.find(c => c.code === profile.currency) || STABLE_CURRENCIES[0];
    return (amount: number, fromCurrencyCode: string): number => {
      const fromCurr = STABLE_CURRENCIES.find(c => c.code === fromCurrencyCode) || STABLE_CURRENCIES[0];
      const usdEquivalent = amount / fromCurr.rateToUSD;
      return usdEquivalent * currentBase.rateToUSD;
    };
  }, [profile.currency]);

  // Handle Google authentications
  const handleLogin = async () => {
    try {
      const u = await loginWithGoogle();
      if (u) {
        setUser(u);
        setCloudSyncStatus("Logged in and synced securely to Cloud.");
        setTimeout(() => setCloudSyncStatus(null), 4000);
      }
    } catch (e: any) {
      console.error("Login trigger error:", e);
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setUser(null);
    setCloudSyncStatus("Disconnected from cloud. Switched to Offline mode.");
    setTimeout(() => setCloudSyncStatus(null), 4500);
  };

  const handleOfflineMerge = async () => {
    if (!user) return;
    setCloudSyncStatus("Synthesizing cached offline data to cloud...");
    const counts = await syncOfflineDataToCloud(user.uid);
    
    // Reload state
    const loadedExpenses = await loadExpenses(user.uid);
    setExpenses(loadedExpenses);
    const loadedSubs = await loadSubscriptions(user.uid);
    setSubscriptions(loadedSubs);

    setCloudSyncStatus(`Synced cache: ${counts.expensesSynced} expenses and ${counts.subsSynced} subscriptions migrated!`);
    setTimeout(() => setCloudSyncStatus(null), 5000);
  };

  // Mutator actions
  const handleAddExpense = async (newExp: Expense) => {
    const updated = [newExp, ...expenses];
    setExpenses(updated);
    await saveExpense(activeUid, newExp);
  };

  const handleRemoveExpense = async (expenseId: string) => {
    const filtered = expenses.filter(e => e.id !== expenseId);
    setExpenses(filtered);
    await removeExpense(activeUid, expenseId);
  };

  const handleImportBankExpenses = async (incomingList: Expense[]) => {
    // Save each
    for (const exp of incomingList) {
      await saveExpense(activeUid, exp);
    }
    // Reload
    const reloaded = await loadExpenses(activeUid);
    setExpenses(reloaded);
    setCloudSyncStatus(`Successfully imported ${incomingList.length} bank transactions.`);
    setTimeout(() => setCloudSyncStatus(null), 4000);
  };

  // Subscription alerting actions
  const handleAddSubscription = async (newSub: Subscription) => {
    setSubscriptions([newSub, ...subscriptions]);
    await saveSubscription(activeUid, newSub);
  };

  const handleRemoveSubscription = async (subId: string) => {
    setSubscriptions(subscriptions.filter(s => s.id !== subId));
    await removeSubscription(activeUid, subId);
  };

  const handleUpdateSubscription = async (updatedSub: Subscription) => {
    setSubscriptions(subscriptions.map(s => s.id === updatedSub.id ? updatedSub : s));
    await saveSubscription(activeUid, updatedSub);
  };

  const handleAddCustomCategory = async (newCatName: string) => {
    if (!profile.customCategories.includes(newCatName)) {
      const updatedCats = [...profile.customCategories, newCatName];
      const updatedProfile = { ...profile, customCategories: updatedCats };
      setProfile(updatedProfile);
      await saveUserProfile(activeUid, updatedProfile);
    }
  };

  const handleBaseCurrencyChange = async (targetCurr: Currency) => {
    const updatedProfile = { ...profile, currency: targetCurr.code };
    setProfile(updatedProfile);
    await saveUserProfile(activeUid, updatedProfile);
  };

  const handleBudgetConfigChange = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const num = parseFloat(data.get('b_val') as string);
    if (!isNaN(num) && num > 0) {
      setMonthlyBudget(num);
      localStorage.setItem('cfg_monthly_budget', String(num));
      setCloudSyncStatus("Monthly budget goal revised.");
      setTimeout(() => setCloudSyncStatus(null), 3000);
    }
  };

  const handleSeedSamples = async () => {
    // Generate sample expenses structured perfectly relative to the current local timeframe (May 2026)
    const samples: Expense[] = [
      {
        id: 'seed-1',
        amount: 142.10,
        currency: 'USD',
        category: 'Food & Dining',
        merchant: 'Whole Foods Market',
        description: 'Weekly organic produce & premium pantry provisions',
        date: '2026-05-30',
        isSyncedBank: true,
        bankName: 'Chase Sapphire Card'
      },
      {
        id: 'seed-2',
        amount: 14.99,
        currency: 'USD',
        category: 'Subscriptions',
        merchant: 'Apple Services',
        description: 'Apple One Premium & iCloud Family Plan',
        date: '2026-05-29',
        isSyncedBank: true,
        bankName: 'Visa Premium ****4210'
      },
      {
        id: 'seed-3',
        amount: 245.00,
        currency: 'USD',
        category: 'Healthcare',
        merchant: 'Equinox Fitness Club',
        description: 'Monthly club membership & wellness access',
        date: '2026-05-27',
        isSyncedBank: false
      },
      {
        id: 'seed-4',
        amount: 68.50,
        currency: 'EUR',
        category: 'Food & Dining',
        merchant: 'Le Bistrot Parisien',
        description: 'Business dinner with design client',
        date: '2026-05-25',
        isSyncedBank: false
      },
      {
        id: 'seed-5',
        amount: 850.00,
        currency: 'USD',
        category: 'Other',
        merchant: 'WeWork Office Space',
        description: 'Dedicated hot desk monthly subscription',
        date: '2026-05-22',
        isSyncedBank: true,
        bankName: 'Silicon Valley Premium'
      },
      {
        id: 'seed-6',
        amount: 45.20,
        currency: 'USD',
        category: 'Travel & Transport',
        merchant: 'Uber Premium Services',
        description: 'Airport luxury transfer ride',
        date: '2026-05-20',
        isSyncedBank: true,
        bankName: 'Visa Premium ****4210'
      },
      {
        id: 'seed-7',
        amount: 1200.00,
        currency: 'GBP',
        category: 'Shopping',
        merchant: 'Selfridges & Co',
        description: 'Bespoke designer wardrobe upgrades',
        date: '2026-05-18',
        isSyncedBank: false
      },
      {
        id: 'seed-8',
        amount: 89.99,
        currency: 'USD',
        category: 'Entertainment',
        merchant: 'Universal Studios',
        description: 'Premium general admission entry pass',
        date: '2026-05-15',
        isSyncedBank: false
      },
      {
        id: 'seed-9',
        amount: 15600.00,
        currency: 'JPY',
        category: 'Food & Dining',
        merchant: 'Sushi Ginza Onodera',
        description: 'Omakase culinary tasting lunch',
        date: '2026-05-12',
        isSyncedBank: true,
        bankName: 'Amex Centurion Card'
      },
      {
        id: 'seed-10',
        amount: 185.30,
        currency: 'USD',
        category: 'Utilities & Bills',
        merchant: 'ConEd Power',
        description: 'Residential climate & grid operations bill',
        date: '2026-05-08',
        isSyncedBank: true,
        bankName: 'Chase Sapphire Card'
      },
      {
        id: 'seed-11',
        amount: 350.00,
        currency: 'USD',
        category: 'Education',
        merchant: 'OReilly Learning Library',
        description: 'Annual corporate technical license key',
        date: '2026-05-05',
        isSyncedBank: false
      }
    ];

    setCloudSyncStatus("Seeding premium sample transactions...");
    try {
      for (const exp of samples) {
        await saveExpense(activeUid, exp);
      }
      const loaded = await loadExpenses(activeUid);
      setExpenses(loaded);
      setCloudSyncStatus("Success: Seeded 11 transactions across 4 currencies to analyze.");
    } catch (e) {
      console.error(e);
      setCloudSyncStatus("Failed to seed sample expenses.");
    }
    setTimeout(() => setCloudSyncStatus(null), 5000);
  };

  // Search & Filter pipelines
  const processedExpenses = useMemo(() => {
    return expenses
      .filter(exp => {
        const matchesQuery = 
          exp.merchant.toLowerCase().includes(searchQuery.toLowerCase()) ||
          exp.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          exp.category.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCategory = selectedCategoryFilter === 'All' || exp.category === selectedCategoryFilter;
        return matchesQuery && matchesCategory;
      })
      .sort((a, b) => {
        if (sortBy === 'date') {
          return sortOrder === 'asc' 
            ? a.date.localeCompare(b.date) 
            : b.date.localeCompare(a.date);
        } else {
          // Convert amount to base currency for relative value sorting!
          const amtA = getConvertedAmount(a.amount, a.currency);
          const amtB = getConvertedAmount(b.amount, b.currency);
          return sortOrder === 'asc' ? amtA - amtB : amtB - amtA;
        }
      });
  }, [expenses, searchQuery, selectedCategoryFilter, sortBy, sortOrder, getConvertedAmount]);

  // Clientside PDF Exporter (Zero external calls, works perfectly offline!)
  const handleExportPDFReport = () => {
    const doc = new jsPDF();
    const homeSymbol = STABLE_CURRENCIES.find(c => c.code === profile.currency)?.symbol || '$';

    // Banner Accent Block
    doc.setFillColor(24, 24, 27); // Dark zinc grey background
    doc.rect(0, 0, 210, 40, 'F');

    // Title text Inside Header Block
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(240, 240, 240); // Soft white
    doc.text("SMART EXPENSE TRACKER REPORT", 14, 24);

    // Metadata lines inside banner
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(161, 161, 170); // Zinc-400
    doc.text(`Generated Date: ${new Date().toLocaleDateString()} | Sync Owner: ${user?.email || 'Standalone Offline Guest'}`, 14, 32);

    // Sections Headers
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(24, 24, 27);
    doc.text("CONSOLIDATED FINANCE AUDIT", 14, 52);

    // Divider Line
    doc.setFillColor(228, 228, 231); // Zinc-200
    doc.line(14, 56, 196, 56);

    // Compute metrics
    const totalCon = expenses.reduce((sum, e) => sum + getConvertedAmount(e.amount, e.currency), 0);
    const mthSpent = expenses
      .filter(e => e.date.startsWith(new Date().toISOString().slice(0, 7)))
      .reduce((sum, e) => sum + getConvertedAmount(e.amount, e.currency), 0);

    // Grid details
    doc.setFont("Helvetica", "semibold");
    doc.setFontSize(10);
    doc.setTextColor(39, 39, 42); // Zinc-800
    doc.text(`Consolidated Selected Base: ${profile.currency} (${homeSymbol})`, 14, 65);
    doc.text(`Total Aggregated Portfolio Spend: ${homeSymbol}${totalCon.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 14, 72);
    doc.text(`Active Budget Allocated: ${homeSymbol}${monthlyBudget.toLocaleString()}`, 14, 79);
    doc.text(`Month Spending: ${homeSymbol}${mthSpent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 14, 86);

    // Expense Log Table Header Block
    doc.setFillColor(244, 244, 245); // Zinc-100 grey table bar
    doc.rect(14, 96, 182, 9, 'F');
    doc.setFont("Helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(63, 63, 70); // Gray text
    doc.text("DATE", 16, 102);
    doc.text("MERCHANT", 45, 102);
    doc.text("SECTOR / CATEGORY", 102, 102);
    doc.text("ORIGINAL", 148, 102);
    doc.text(`CONVERTED (${profile.currency})`, 173, 102);

    // Build Table lines
    doc.setFont("Helvetica", "normal");
    doc.setFontSize(8);
    let y = 112;
    const pageLimit = 275;

    processedExpenses.forEach((e) => {
      if (y > pageLimit) {
        doc.addPage();
        y = 25; // Header buffer for next sheets
        doc.setFillColor(244, 244, 245);
        doc.rect(14, 15, 182, 9, 'F');
        doc.setFont("Helvetica", "bold");
        doc.text("DATE", 16, 21);
        doc.text("MERCHANT", 45, 21);
        doc.text("SECTOR / CATEGORY", 102, 21);
        doc.text("ORIGINAL", 148, 21);
        doc.text(`CONVERTED (${profile.currency})`, 173, 21);
        doc.setFont("Helvetica", "normal");
        y = 31;
      }

      const conAmount = getConvertedAmount(e.amount, e.currency);
      const originSymbol = STABLE_CURRENCIES.find(c => c.code === e.currency)?.symbol || '';

      doc.text(e.date, 16, y);
      
      const limitedMerch = e.merchant.length > 28 ? e.merchant.slice(0, 25) + '...' : e.merchant;
      doc.text(limitedMerch, 45, y);
      doc.text(e.category, 102, y);
      doc.text(`${originSymbol}${e.amount.toFixed(2)} ${e.currency}`, 148, y);
      doc.text(`${homeSymbol}${conAmount.toFixed(2)}`, 173, y);

      // Light underline
      doc.setDrawColor(244, 244, 245);
      doc.line(14, y + 2, 196, y + 2);

      y += 8;
    });

    // Save
    doc.save(`Smart_Budget_Statement_${new Date().toISOString().slice(0,10)}.pdf`);
    setCloudSyncStatus("PDF Statement generated and downloaded successfully.");
    setTimeout(() => setCloudSyncStatus(null), 3500);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans selection:bg-[#c5a059] selection:text-zinc-950 pb-16">
      {/* Upper Navigation Rail */}
      <nav id="app-nav" className="sticky top-0 z-40 bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800 px-4 py-3.5 sm:px-8 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#c5a059] to-[#ebd09b] p-[1.5px] shadow-md gold-glow">
            <div className="w-full h-full bg-zinc-900 rounded-[10px] flex items-center justify-center font-bold text-lg text-[#c5a059]">
               $
            </div>
          </div>
          <div>
            <h1 className="text-md sm:text-2xl font-normal font-serif italic text-zinc-100 tracking-wide flex items-center gap-1.5">
              Aurelius Finance
            </h1>
            <span className="text-[10px] font-mono text-[#c5a059]/80 tracking-widest uppercase">SECURED CONSOLIDATION SYSTEM V1.0</span>
          </div>
        </div>

        {/* Global Connection Badge Status Header */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 border border-zinc-850 px-3 py-1.5 rounded-lg bg-zinc-950/60">
            {isFirebaseEnabled ? (
              <>
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-[10px] font-mono text-zinc-300 font-semibold" id="conn-state">CLOUD SYNC READY</span>
              </>
            ) : (
              <>
                <span className="w-2.5 h-2.5 bg-amber-500 rounded-full" />
                <span className="text-[10px] font-mono text-zinc-300 font-semibold" id="conn-state">OFFLINE PORTABLE MODE</span>
              </>
            )}
          </div>

          {isAuthLoading ? (
            <span className="text-xs font-mono text-zinc-500">Checking credentials...</span>
          ) : user ? (
            <div className="flex items-center gap-2.5">
              <span className="text-xs text-zinc-400 font-mono hidden md:inline">{user.email}</span>
              {/* Sync cache button */}
              <button 
                onClick={handleOfflineMerge}
                className="bg-zinc-800 hover:bg-zinc-750 text-emerald-400 text-xs px-2.5 py-1.5 rounded-lg font-mono flex items-center gap-1 transition-colors"
                title="Migrate offline records to cloud database"
              >
                <CloudLightning className="w-3.5 h-3.5" /> Sync Cache
              </button>
              <button 
                id="btn-logout"
                onClick={handleLogout}
                className="p-2 border border-zinc-800 hover:text-red-400 rounded-xl transition-colors bg-zinc-950"
                title="Secure Disconnection"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            isFirebaseEnabled && (
              <button 
                id="btn-login"
                onClick={handleLogin}
                className="bg-emerald-500 hover:bg-emerald-600 text-black px-4 py-2 rounded-xl text-xs font-semibold font-mono flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" /> Linking with Google
              </button>
            )
          )}
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-8 pt-8 space-y-8">
        
        {/* Sync / Success indicator banner */}
        <AnimatePresence>
          {cloudSyncStatus && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-emerald-950/20 border border-emerald-900/60 text-emerald-400 text-xs p-3.5 rounded-2xl flex items-center gap-2.5 font-mono shadow-xs mt-2"
              id="top-sync-banner"
            >
              <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
              <span>{cloudSyncStatus}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Premium Tab Bar Selection */}
        <div className="flex flex-wrap border border-zinc-800 bg-zinc-900/60 p-1.5 rounded-2xl gap-1.5 shadow-md gold-glow" id="aurelius-tabs">
          <button
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-mono text-xs font-semibold cursor-pointer transition-all ${
              activeTab === 'analytics'
                ? 'bg-[#c5a059]/10 text-[#c5a059] border border-[#c5a059]/35'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/60 border border-transparent'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Dashboard</span>
          </button>

          <button
            onClick={() => setActiveTab('ai-advisor')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-mono text-xs font-semibold cursor-pointer transition-all ${
              activeTab === 'ai-advisor'
                ? 'bg-[#c5a059]/10 text-[#c5a059] border border-[#c5a059]/35'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/60 border border-transparent'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#c5a059]" />
            <span>AI Advisor</span>
          </button>

          <button
            onClick={() => setActiveTab('ledger')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-mono text-xs font-semibold cursor-pointer transition-all ${
              activeTab === 'ledger'
                ? 'bg-[#c5a059]/10 text-[#c5a059] border border-[#c5a059]/35'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/60 border border-transparent'
            }`}
          >
            <ReceiptText className="w-4 h-4" />
            <span>Expenditures Log</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('scanner');
            }}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-mono text-xs font-semibold cursor-pointer transition-all relative ${
              activeTab === 'scanner'
                ? 'bg-[#c5a059]/10 text-[#c5a059] border border-[#c5a059]/35'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/60 border border-transparent'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Scan & Input</span>
            {importedScannerBuffer && (
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-[#c5a059] rounded-full animate-ping" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('banking')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-mono text-xs font-semibold cursor-pointer transition-all ${
              activeTab === 'banking'
                ? 'bg-[#c5a059]/10 text-[#c5a059] border border-[#c5a059]/35'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/60 border border-transparent'
            }`}
          >
            <CreditCard className="w-4 h-4" />
            <span>Bank Connections</span>
          </button>

          <button
            onClick={() => setActiveTab('subscriptions')}
            className={`flex items-center gap-2 py-2.5 px-4 rounded-xl font-mono text-xs font-semibold cursor-pointer transition-all ${
              activeTab === 'subscriptions'
                ? 'bg-[#c5a059]/10 text-[#c5a059] border border-[#c5a059]/35'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-850/60 border border-transparent'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span>Recurring Bills</span>
          </button>
        </div>

        {/* Dynamic active tab workspace loading with animated transitions */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {activeTab === 'ai-advisor' && (
              <AIAdvisor 
                expenses={expenses}
                subscriptions={subscriptions}
                monthlyBudget={monthlyBudget}
                baseCurrency={{
                  code: profile.currency,
                  name: STABLE_CURRENCIES.find(c => c.code === profile.currency)?.name || 'US Dollar',
                  symbol: STABLE_CURRENCIES.find(c => c.code === profile.currency)?.symbol || '$',
                  rateToUSD: STABLE_CURRENCIES.find(c => c.code === profile.currency)?.rateToUSD || 1
                }}
              />
            )}

            {activeTab === 'analytics' && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
                <div className="md:col-span-8 space-y-6">
                  {/* Real-time Visualization Dashboard */}
                  <Dashboard 
                    expenses={expenses} 
                    baseCurrency={{
                      code: profile.currency,
                      name: STABLE_CURRENCIES.find(c => c.code === profile.currency)?.name || 'US Dollar',
                      symbol: STABLE_CURRENCIES.find(c => c.code === profile.currency)?.symbol || '$',
                      rateToUSD: STABLE_CURRENCIES.find(c => c.code === profile.currency)?.rateToUSD || 1
                    }}
                    onBaseCurrencyChange={handleBaseCurrencyChange}
                    monthlyBudget={monthlyBudget}
                  />
                </div>

                <div className="md:col-span-4 space-y-6">
                  {/* Setting Monthly Budget target */}
                  <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl shadow-sm space-y-3.5 gold-glow">
                    <h4 className="text-xs font-mono text-[#c5a059] tracking-wider uppercase">Monthly Budget Target</h4>
                    <p className="text-xs text-zinc-400">Configure your global monthly targeted threshold. The analytics engine adjusts instantly.</p>
                    <form onSubmit={handleBudgetConfigChange} className="flex gap-2">
                      <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-xl px-3 w-full">
                        <span className="text-zinc-400 mr-1.5 font-mono">{STABLE_CURRENCIES.find(c => c.code === profile.currency)?.symbol || '$'}</span>
                        <input 
                          name="b_val"
                          type="number"
                          step="50"
                          placeholder="New monthly budget limit"
                          defaultValue={monthlyBudget}
                          className="bg-transparent text-zinc-200 text-xs py-2.5 w-full outline-hidden font-mono focus:ring-0"
                        />
                      </div>
                      <button 
                        type="submit"
                        className="bg-[#c5a059] hover:bg-[#ebd09b] text-[#050505] px-4 rounded-xl text-xs font-semibold font-mono transition-colors cursor-pointer"
                        id="btn-save-budget"
                      >
                        Revise
                      </button>
                    </form>
                  </div>

                  {/* Portfolio summary overview */}
                  <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl shadow-sm space-y-4">
                    <h4 className="text-xs font-mono text-zinc-400 tracking-wider">AURELIUS CONSOLIDATION HUD</h4>
                    <div className="grid grid-cols-2 gap-3.5 text-center">
                      <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850/80">
                        <span className="text-[10px] text-zinc-500 font-mono block uppercase">Ledger Items</span>
                        <span className="text-xl font-serif italic text-zinc-100 font-medium block mt-1">{expenses.length}</span>
                      </div>
                      <div className="bg-zinc-950 p-3 rounded-xl border border-zinc-850/80">
                        <span className="text-[10px] text-zinc-500 font-mono block uppercase">Active Currencies</span>
                        <span className="text-xl font-serif italic text-[#c5a059] font-medium block mt-1">
                          {Array.from(new Set(expenses.map(e => e.currency))).length || 1}
                        </span>
                      </div>
                    </div>
                    {expenses.length > 0 && (
                      <button 
                        onClick={() => setActiveTab('ledger')}
                        className="w-full text-center py-2 bg-zinc-950 hover:bg-zinc-850 border border-zinc-850 text-zinc-400 hover:text-[#c5a059] text-xs font-mono rounded-xl transition-all duration-150 cursor-pointer"
                      >
                        Inspect Complete Audit Ledger &rarr;
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'ledger' && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xs">
                <div className="bg-zinc-950/80 p-5 border-b border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-serif italic font-normal text-zinc-100 flex items-center gap-1.5 tracking-wide">
                       Audited Expenditures
                    </h3>
                    <p className="text-xs text-zinc-400">Search, filter, zoom, and inspect details of all processed expenses</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button 
                      onClick={handleSeedSamples}
                      className="bg-[#c5a059]/10 border border-[#c5a059]/35 hover:border-[#c5a059] text-[#c5a059] px-3.5 py-2 rounded-xl text-xs font-semibold font-mono flex items-center gap-1.5 cursor-pointer transition-all duration-200 shadow-xs"
                      id="btn-seed-samples"
                    >
                      <Sparkles className="w-4 h-4 text-[#c5a059] animate-pulse" /> Seed Premium Samples
                    </button>
                    <button 
                      onClick={handleExportPDFReport}
                      className="bg-zinc-900 border border-zinc-800 hover:text-[#c5a059] hover:border-zinc-700 text-zinc-350 px-3.5 py-2 rounded-xl text-xs font-semibold font-mono flex items-center gap-1.5 cursor-pointer transition-colors"
                      id="btn-export-pdf"
                    >
                      <Download className="w-4 h-4" /> Export Report (PDF)
                    </button>
                  </div>
                </div>

                {/* Filtering Controls Panel */}
                <div className="p-5 border-b border-zinc-800/80 bg-zinc-950/20 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Search Bar query */}
                  <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-xl px-3 group focus-within:border-[#c5a059]/50 transition-colors">
                    <Search className="w-4 h-4 text-zinc-500 mr-2 shrink-0 group-focus-within:text-[#c5a059]" />
                    <input 
                      type="text" 
                      placeholder="Search keywords, merchant..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-transparent text-zinc-200 text-xs py-2.5 w-full outline-hidden font-mono"
                      id="table-search-input"
                    />
                  </div>

                  {/* Dropdown categorized */}
                  <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-xl px-3">
                    <span className="text-[10px] font-mono text-zinc-500 uppercase mr-1.5 shrink-0">SECTOR:</span>
                    <select 
                      value={selectedCategoryFilter} 
                      onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                      className="bg-transparent w-full outline-hidden text-xs text-zinc-300 py-2.5"
                      id="category-filter-select"
                    >
                      <option value="All">All Categories</option>
                      {profile.customCategories.map((cat, ind) => (
                        <option key={ind} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>

                  {/* Sorter Selector */}
                  <div className="flex items-center bg-zinc-950 border border-zinc-850 rounded-xl px-3 justify-between">
                    <div className="flex items-center min-w-0">
                      <SlidersHorizontal className="w-4 h-4 text-zinc-500 mr-1.5 shrink-0" />
                      <select 
                        value={sortBy} 
                        onChange={(e) => setSortBy(e.target.value as 'date' | 'amount')}
                        className="bg-transparent outline-hidden text-xs text-zinc-300 py-2.5"
                        id="sort-key-select"
                      >
                        <option value="date">Sort by Date</option>
                        <option value="amount">Sort by Cost</option>
                      </select>
                    </div>
                    <button 
                      onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-zinc-850 bg-zinc-900 text-zinc-400 shrink-0 select-none hover:text-[#c5a059] hover:border-[#c5a059]/40 transition-colors"
                      title="Toggle Ascending/Descending"
                    >
                      {sortOrder.toUpperCase()}
                    </button>
                  </div>
                </div>

                {/* Expenditures List rendering */}
                <div className="divide-y divide-zinc-850 overflow-x-auto">
                  {processedExpenses.length === 0 ? (
                    <div className="p-12 text-center text-zinc-500 font-mono text-xs" id="empty-table-log">
                      No matching transactions discovered.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse min-w-[600px]">
                      <thead>
                        <tr className="bg-zinc-950/40 text-[10px] font-mono text-zinc-500 uppercase border-b border-zinc-850">
                          <th className="py-3 px-5">DATE</th>
                          <th className="py-3 px-5">MERCHANT & DESC</th>
                          <th className="py-3 px-5">CATEGORY / SECTOR</th>
                          <th className="py-3 px-5 text-right">ORIGINAL COST</th>
                          <th className="py-3 px-5 text-right">VALUE ({profile.currency})</th>
                          <th className="py-3 px-5 text-center">ACTION</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-850/60">
                        {processedExpenses.map((exp) => {
                          const localConv = getConvertedAmount(exp.amount, exp.currency);
                          const origSymbol = STABLE_CURRENCIES.find(c => c.code === exp.currency)?.symbol || '';
                          
                          return (
                            <tr key={exp.id} className="text-xs group hover:bg-zinc-950/50 transition-colors" id={`row-${exp.id}`}>
                              <td className="py-3.5 px-5 font-mono text-zinc-400 whitespace-nowrap">{exp.date}</td>
                              <td className="py-3.5 px-5">
                                <div>
                                  <span className="font-bold text-zinc-100 flex items-center gap-1">
                                    {exp.merchant}
                                    {exp.isSyncedBank && (
                                      <span className="bg-emerald-950/40 text-emerald-400 border border-emerald-900/30 font-mono text-[8px] px-1.5 py-0.5 rounded font-normal" title={`Synced from: ${exp.bankName}`}>
                                        BANK
                                      </span>
                                    )}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 block mt-0.5 max-w-xs truncate">{exp.description}</span>
                                </div>
                              </td>
                              <td className="py-3.5 px-5">
                                <span className="inline-flex items-center gap-1 bg-zinc-950 text-zinc-400 px-2.5 py-1 rounded-md border border-zinc-850 text-[10px] font-mono">
                                  <Bookmark className="w-3 h-3 text-[#c5a059]" /> {exp.category}
                                </span>
                              </td>
                              <td className="py-3.5 px-5 text-right font-mono text-zinc-450 whitespace-nowrap">
                                {origSymbol}{exp.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <span className="text-[10px]">{exp.currency}</span>
                              </td>
                              <td className="py-3.5 px-5 text-right font-mono font-bold text-zinc-200 whitespace-nowrap">
                                {STABLE_CURRENCIES.find(c => c.code === profile.currency)?.symbol || '$'}
                                {localConv.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>
                              <td className="py-3.5 px-5 text-center whitespace-nowrap">
                                <button 
                                  id={`btn-delete-exp-${exp.id}`}
                                  onClick={() => handleRemoveExpense(exp.id)}
                                  className="p-1 px-1.5 hover:bg-red-500/10 rounded-md text-zinc-500 hover:text-red-400 transition-colors cursor-pointer border border-transparent hover:border-red-500/20"
                                  title="Remove transaction entry"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'scanner' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                <div className="space-y-4">
                  {/* AI Scanner Module */}
                  <ReceiptScanner 
                    onScanComplete={(parsedObject) => {
                      // Buffers extracted details into manual entry forms
                      setImportedScannerBuffer({
                        amount: parsedObject.amount,
                        currency: parsedObject.currency,
                        category: parsedObject.category,
                        merchant: parsedObject.merchant,
                        description: parsedObject.description || 'Scanned Receipt Transaction',
                        date: parsedObject.date || new Date().toISOString().slice(0, 10),
                        isSyncedBank: false
                      });
                      
                      // Add category if not existing
                      if (parsedObject.category && !profile.customCategories.includes(parsedObject.category)) {
                        handleAddCustomCategory(parsedObject.category);
                      }
                      setCloudSyncStatus("Receipt scanned correctly! Details have been buffered into the manual form on the right.");
                      setTimeout(() => setCloudSyncStatus(null), 4000);
                    }}
                  />
                  {importedScannerBuffer && (
                    <div className="p-4 bg-[#c5a059]/10 border border-[#c5a059]/30 rounded-2xl flex items-center justify-between">
                      <div className="text-xs font-mono text-zinc-300">
                        <span className="text-[#c5a059] font-bold">● Buffered Details Ready:</span> Save or revise the values in the transaction form.
                      </div>
                      <button 
                        onClick={() => setImportedScannerBuffer(null)} 
                        className="text-[10px] font-mono text-zinc-500 hover:text-zinc-300 underline cursor-pointer"
                      >
                        Reset Buffer
                      </button>
                    </div>
                  )}
                </div>

                <ExpenseForm 
                  onAddExpense={handleAddExpense} 
                  categories={profile.customCategories}
                  onAddCategory={handleAddCustomCategory}
                  initialData={importedScannerBuffer}
                  onClearInitialData={() => setImportedScannerBuffer(null)}
                  baseCurrencyCode={profile.currency}
                />
              </div>
            )}

            {activeTab === 'banking' && (
              <div className="max-w-2xl mx-auto">
                <BankSync 
                  onImportExpenses={handleImportBankExpenses}
                  baseCurrencyCode={profile.currency}
                />
              </div>
            )}

            {activeTab === 'subscriptions' && (
              <div className="max-w-2xl mx-auto">
                <SubscriptionAlerts 
                  subscriptions={subscriptions}
                  onAddSubscription={handleAddSubscription}
                  onRemoveSubscription={handleRemoveSubscription}
                  onUpdateSubscription={handleUpdateSubscription}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
