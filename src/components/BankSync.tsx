import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, ShieldCheck, RefreshCw, CheckCircle2, 
  ArrowRight, CreditCard, Link as LinkIcon, Lock, Key, AlertCircle
} from 'lucide-react';
import { BankAccount, Expense } from '../types';

interface BankSyncProps {
  onImportExpenses: (incoming: Expense[]) => void;
  baseCurrencyCode: string;
}

const PRESET_BANKS: BankAccount[] = [
  { id: 'bank_chase', bankName: 'Chase Personal Checking', accountType: 'Salary Account', last4: '8841', balance: 14850.50, currency: 'USD', isLinked: false },
  { id: 'bank_bofa', bankName: 'BofA Premium Rewards', accountType: 'Credit Card', last4: '0029', balance: -1250.00, currency: 'USD', isLinked: false },
  { id: 'bank_barclays', bankName: 'Barclays Premier Savings', accountType: 'High Interest Savings', last4: '9921', balance: 25000.00, currency: 'GBP', isLinked: false },
  { id: 'bank_hsbc', bankName: 'HSBC Advance Account', accountType: 'Checking Wallet', last4: '3448', balance: 5600.00, currency: 'EUR', isLinked: false }
];

// Seed some realistic transactions matching each bank to pull during sync
const MOCK_BANK_TRANSACTIONS: Record<string, Omit<Expense, 'id'>[]> = {
  bank_chase: [
    { amount: 1540.00, currency: 'USD', category: 'Salary/Income', merchant: 'Alphabet Inc Inc payroll', description: 'Monthly Payroll Transfer', isSyncedBank: true, bankName: 'Chase Personal Checking', date: new Date().toISOString().slice(0, 10) },
    { amount: 45.50, currency: 'USD', category: 'Food & Dining', merchant: 'Starbucks Coffee', description: 'Beverages and pastries', isSyncedBank: true, bankName: 'Chase Personal Checking', date: new Date(Date.now() - 86400000).toISOString().slice(0, 10) },
    { amount: 12.99, currency: 'USD', category: 'Subscriptions', merchant: 'Netflix Premium', description: 'Monthly subscription plan', isSyncedBank: true, bankName: 'Chase Personal Checking', date: new Date(Date.now() - 172800000).toISOString().slice(0, 10) }
  ],
  bank_bofa: [
    { amount: 175.00, currency: 'USD', category: 'Travel & Transport', merchant: 'Delta Air Lines', description: 'Flight booking upgrades', isSyncedBank: true, bankName: 'BofA Premium Rewards', date: new Date().toISOString().slice(0, 10) },
    { amount: 94.20, currency: 'USD', category: 'Shopping', merchant: 'Amazon Digital Products', description: 'Household goods and chargers', isSyncedBank: true, bankName: 'BofA Premium Rewards', date: new Date(Date.now() - 86400000).toISOString().slice(0, 10) }
  ],
  bank_barclays: [
    { amount: 350.00, currency: 'GBP', category: 'Utilities & Bills', merchant: 'British Gas plc', description: 'Gas/Power monthly cycle billing', isSyncedBank: true, bankName: 'Barclays Premier Savings', date: new Date(Date.now() - 259200000).toISOString().slice(0, 10) },
    { amount: 42.00, currency: 'GBP', category: 'Entertainment', merchant: 'Odeon Cinemas London', description: 'IMAX Tickets and snacks', isSyncedBank: true, bankName: 'Barclays Premier Savings', date: new Date(Date.now() - 345600000).toISOString().slice(0, 10) }
  ],
  bank_hsbc: [
    { amount: 84.00, currency: 'EUR', category: 'Healthcare', merchant: 'Apotheke Munich', description: 'Medical prescription supply', isSyncedBank: true, bankName: 'HSBC Advance Account', date: new Date(Date.now() - 86400000).toISOString().slice(0, 10) },
    { amount: 120.00, currency: 'EUR', category: 'Travel & Transport', merchant: 'Deutsche Bahn Ticket', description: 'Train trip Berlin to Munich', isSyncedBank: true, bankName: 'HSBC Advance Account', date: new Date(Date.now() - 172800000).toISOString().slice(0, 10) }
  ]
};

export default function BankSync({ onImportExpenses, baseCurrencyCode }: BankSyncProps) {
  const [banks, setBanks] = useState<BankAccount[]>(() => {
    const cached = localStorage.getItem('linked_banks');
    return cached ? JSON.parse(cached) : PRESET_BANKS;
  });

  const [selectedBank, setSelectedBank] = useState<BankAccount | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [pendingTransactions, setPendingTransactions] = useState<Omit<Expense, 'id'>[]>([]);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const saveBanks = (updated: BankAccount[]) => {
    setBanks(updated);
    localStorage.setItem('linked_banks', JSON.stringify(updated));
  };

  const handleOpenLinkModal = (bank: BankAccount) => {
    setSelectedBank(bank);
    setUsername('');
    setPassword('');
  };

  const handleLinkBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) return;

    setIsConnecting(true);
    // Simulate Plaid secure protocol link (2.0s duration)
    await new Promise((resolve) => setTimeout(resolve, 1800));

    const updated = banks.map(b => {
      if (b.id === selectedBank?.id) {
        return { ...b, isLinked: true, lastSynced: new Date().toISOString() };
      }
      return b;
    });

    saveBanks(updated);
    setIsConnecting(false);

    // Load static mock transactions into pending feed to pull
    const trans = MOCK_BANK_TRANSACTIONS[selectedBank?.id || ''] || [];
    setPendingTransactions(trans);
    setSyncStatus(`Connected securely to ${selectedBank?.bankName}!`);
    setTimeout(() => setSyncStatus(null), 4000);
    setSelectedBank(null);
  };

  const handleUnlinkBank = (bankId: string) => {
    const updated = banks.map(b => b.id === bankId ? { ...b, isLinked: false, lastSynced: undefined } : b);
    saveBanks(updated);
    setPendingTransactions([]);
  };

  const handleDownloadPending = () => {
    if (pendingTransactions.length === 0) return;

    // Convert into active expenses by seeding unique random IDs
    const finalExpenses: Expense[] = pendingTransactions.map((pt, index) => ({
      ...pt,
      id: `synced_b_${Date.now()}_${index}`
    }));

    onImportExpenses(finalExpenses);
    setPendingTransactions([]);
    setSyncStatus("Successfully imported and categorized transaction feeds!");
    setTimeout(() => setSyncStatus(null), 4000);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 id="banksync-title" className="text-lg font-serif italic text-zinc-100 flex items-center gap-2 font-normal tracking-wide">
            <ShieldCheck className="text-emerald-500 w-5 h-5" /> Secured Bank Syncing
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">Link your active card, credit line, or salary debit accounts directly to auto-sync transactions.</p>
        </div>
        <div className="bg-emerald-950/20 border border-emerald-900/40 text-emerald-400 text-[10px] font-mono px-2.5 py-1 rounded-full flex items-center gap-1">
          <Lock className="w-3.5 h-3.5" /> 256-BIT ENCRYPTED BY DEFAULT
        </div>
      </div>

      {syncStatus && (
        <div className="p-3 bg-emerald-950/30 border border-emerald-900/50 rounded-xl text-emerald-300 text-xs font-mono flex items-center gap-2 animate-bounce" id="sync-toast">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{syncStatus}</span>
        </div>
      )}

      {/* Linked Accounts Directory */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {banks.map(bank => (
          <div 
            key={bank.id} 
            className={`p-4 rounded-xl border flex flex-col justify-between h-40 relative group overflow-hidden transition-all ${
              bank.isLinked 
                ? 'bg-zinc-950/40 border-zinc-800 hover:border-emerald-900/50' 
                : 'bg-zinc-950/20 border-zinc-800/80 hover:border-zinc-700'
            }`}
          >
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[10px] font-mono text-zinc-500 tracking-wider uppercase">{bank.accountType}</span>
                <h4 className="text-sm font-semibold text-zinc-200 mt-0.5">{bank.bankName}</h4>
                <p className="text-xs font-mono text-zinc-400 mt-1">•••• {bank.last4}</p>
              </div>
              <div className="p-2 bg-zinc-900 rounded-lg text-zinc-400">
                <Building2 className="w-4 h-4" />
              </div>
            </div>

            <div className="flex justify-between items-end border-t border-zinc-900 pt-3">
              <div>
                <p className="text-[9px] font-mono text-zinc-500">CURRENT BALANCE</p>
                <p className="text-xs font-mono text-zinc-300 font-bold">
                  {bank.currency} {bank.balance.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </p>
              </div>

              {bank.isLinked ? (
                <div className="flex gap-1.5 items-center">
                  <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1 font-bold">
                    <CheckCircle2 className="w-3 h-3" /> LINKED
                  </span>
                  <button 
                    onClick={() => handleUnlinkBank(bank.id)}
                    className="text-[10px] font-mono text-red-400 hover:underline cursor-pointer"
                  >
                    Disconnect
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => handleOpenLinkModal(bank)}
                  className="bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-emerald-400 text-zinc-300 text-xs px-2.5 py-1.5 rounded-lg font-mono flex items-center gap-1.5 transition-all"
                >
                  <LinkIcon className="w-3 h-3" /> Connect Account
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Connect overlay popup simulation */}
      <AnimatePresence>
        {selectedBank && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 z-50" id="bank-mfa-overlay">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl w-full max-w-sm space-y-4 shadow-xl"
            >
              <div className="flex items-center gap-3 border-b border-zinc-800 pb-3">
                <div className="p-2.5 bg-emerald-950/30 text-emerald-400 border border-emerald-900/40 rounded-xl">
                  <ShieldCheck className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-md font-bold text-zinc-100">Secured Bank Sign-In</h4>
                  <p className="text-xs text-zinc-400">{selectedBank.bankName}</p>
                </div>
              </div>

              {isConnecting ? (
                <div className="flex flex-col items-center justify-center py-6 space-y-3">
                  <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
                  <p className="text-xs font-mono text-zinc-300">Synchronising database tokens...</p>
                  <p className="text-[10px] text-zinc-550">Authenticating MFA tokens & security certificates...</p>
                </div>
              ) : (
                <form onSubmit={handleLinkBank} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-zinc-400 uppercase">username</label>
                    <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg px-3">
                      <Key className="w-4 h-4 text-zinc-500 mr-2 shrink-0" />
                      <input 
                        type="text" 
                        required
                        placeholder="my_bank_id"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="bg-transparent text-zinc-200 text-xs py-2.5 w-full outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-zinc-400 uppercase">Password</label>
                    <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-lg px-3">
                      <Lock className="w-4 h-4 text-zinc-500 mr-2 shrink-0" />
                      <input 
                        type="password" 
                        required
                        placeholder="••••••••••"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="bg-transparent text-zinc-200 text-xs py-2.5 w-full outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button 
                      type="button" 
                      onClick={() => setSelectedBank(null)}
                      className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs py-2 rounded-lg font-semibold"
                    >
                      Abort
                    </button>
                    <button 
                      type="submit" 
                      className="w-full bg-emerald-500 hover:bg-emerald-600 text-black text-xs py-2 rounded-lg font-semibold flex items-center justify-center gap-1.5"
                    >
                      Authenticate Account <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Synchronized Transactions Pending Feed */}
      {pendingTransactions.length > 0 && (
        <div className="bg-zinc-950/70 border border-zinc-800 p-4 rounded-xl space-y-3" id="pending-sync-module">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-ping" />
              <h4 className="text-xs font-mono font-bold text-zinc-200">PENDING TRANSACTIONS AUDITED ({pendingTransactions.length})</h4>
            </div>
            <button 
              onClick={handleDownloadPending}
              className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500 hover:text-black py-1.5 px-3 rounded-lg text-xs font-semibold font-mono flex items-center gap-1.5 transition-all"
            >
              Sync and Import feeds <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-zinc-900 border-t border-zinc-900 pt-1">
            {pendingTransactions.map((trx, idx) => (
              <div key={idx} className="flex justify-between items-center py-2 text-xs">
                <div>
                  <h5 className="font-semibold text-zinc-200">{trx.merchant}</h5>
                  <p className="text-[10px] text-zinc-500 font-mono mt-0.5">{trx.category} • {trx.bankName} • {trx.date}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono font-bold text-emerald-400">
                    {trx.currency} {trx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-[9px] text-zinc-500 font-mono italic">Validated OCR matched</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
