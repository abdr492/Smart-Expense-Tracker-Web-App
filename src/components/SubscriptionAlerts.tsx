import React, { useState, useMemo } from 'react';
import { Subscription, BillingFrequency, STABLE_CURRENCIES } from '../types';
import { 
  Bell, Calendar, Plus, Trash2, Check, AlertTriangle, 
  HelpCircle, CreditCard, ChevronDown, CheckCircle, RefreshCw 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SubscriptionAlertsProps {
  subscriptions: Subscription[];
  onAddSubscription: (sub: Subscription) => void;
  onRemoveSubscription: (subId: string) => void;
  onUpdateSubscription: (sub: Subscription) => void;
}

export default function SubscriptionAlerts({ 
  subscriptions, 
  onAddSubscription, 
  onRemoveSubscription, 
  onUpdateSubscription 
}: SubscriptionAlertsProps) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [frequency, setFrequency] = useState<BillingFrequency>('monthly');
  const [category, setCategory] = useState('Subscriptions');
  const [nextDueDate, setNextDueDate] = useState('');
  const [alertDaysBefore, setAlertDaysBefore] = useState('3');

  // Calculate days remaining to due dates
  const alertsEvaluated = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    return subscriptions.map(sub => {
      const due = new Date(sub.nextDueDate);
      due.setHours(0, 0, 0, 0);
      const diffMs = due.getTime() - today.getTime();
      const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      let severity: 'critical' | 'alert' | 'healthy' | 'overdue' = 'healthy';
      if (daysLeft < 0) {
        severity = 'overdue';
      } else if (daysLeft <= 1) {
        severity = 'critical';
      } else if (daysLeft <= sub.alertDaysBefore) {
        severity = 'alert';
      }

      return {
        ...sub,
        daysLeft,
        severity
      };
    }).sort((a, b) => a.daysLeft - b.daysLeft);
  }, [subscriptions]);

  // Aggregate active alert boxes for attention
  const activeAlerts = useMemo(() => {
    return alertsEvaluated.filter(sub => sub.severity === 'critical' || sub.severity === 'alert' || sub.severity === 'overdue');
  }, [alertsEvaluated]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !amount || !nextDueDate) return;

    const newSub: Subscription = {
      id: `sub_${Date.now()}`,
      name,
      amount: parseFloat(amount),
      currency,
      frequency,
      category,
      nextDueDate,
      alertDaysBefore: parseInt(alertDaysBefore),
      isActive: true
    };

    onAddSubscription(newSub);
    
    // Reset forms
    setName('');
    setAmount('');
    setNextDueDate('');
    setShowAddForm(false);
  };

  // Mark subscription as paid to advance due date forward
  const handleMarkAsPaid = (sub: Subscription) => {
    const currentDue = new Date(sub.nextDueDate);
    let nextDue: Date;

    if (sub.frequency === 'weekly') {
      nextDue = new Date(currentDue.setDate(currentDue.getDate() + 7));
    } else if (sub.frequency === 'monthly') {
      nextDue = new Date(currentDue.setMonth(currentDue.getMonth() + 1));
    } else {
      nextDue = new Date(currentDue.setFullYear(currentDue.getFullYear() + 1));
    }

    const updatedSub: Subscription = {
      ...sub,
      nextDueDate: nextDue.toISOString().slice(0, 10)
    };

    onUpdateSubscription(updatedSub);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl shadow-sm space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 id="recurring-title" className="text-lg font-serif italic text-zinc-100 flex items-center gap-2 font-normal tracking-wide">
            <Bell className="text-emerald-500 w-5 h-5" /> Recurring Bills & Subscriptions
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">Control recurring monthly utility contracts, gym fees, cloud items, and credit card annual fee dates.</p>
        </div>
        <button 
          id="btn-trigger-add-sub"
          onClick={() => setShowAddForm(!showAddForm)}
          className="bg-zinc-950 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 hover:text-emerald-400 px-3 py-1.5 rounded-xl text-xs font-mono flex items-center gap-1.5 transition-all"
        >
          {showAddForm ? 'Hide Form' : <><Plus className="w-4 h-4" /> Add Bill</>}
        </button>
      </div>

      {/* Dynamic Alerts HUD if bills are due */}
      {activeAlerts.length > 0 && (
        <div id="sub-active-warnings" className="space-y-3">
          {activeAlerts.map(alertSub => (
            <div 
              key={alertSub.id}
              className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                alertSub.severity === 'overdue' 
                  ? 'bg-red-950/20 border-red-900/50 text-red-450' 
                  : alertSub.severity === 'critical'
                  ? 'bg-amber-950/20 border-amber-900/50 text-amber-450'
                  : 'bg-zinc-950 border-zinc-800 text-zinc-300'
              }`}
            >
              <div className="flex gap-2.5 items-start">
                <AlertTriangle className={`w-5 h-5 shrink-0 mt-0.5 ${alertSub.severity === 'overdue' ? 'text-red-500' : 'text-amber-500 animate-bounce'}`} />
                <div>
                  <h4 className="font-bold text-sm text-zinc-100">{alertSub.name}</h4>
                  <p className="font-mono mt-0.5">
                    {alertSub.daysLeft < 0 
                      ? `OVERDUE by ${Math.abs(alertSub.daysLeft)} days!` 
                      : alertSub.daysLeft === 0 
                      ? 'Payment is DUE TODAY!' 
                      : alertSub.daysLeft === 1
                      ? 'Due tomorrow!'
                      : `${alertSub.daysLeft} days remaining (${alertSub.nextDueDate})`}
                  </p>
                  <p className="text-[10px] text-zinc-550 mt-0.5 font-mono">
                    AMOUNT: {alertSub.currency} {alertSub.amount.toFixed(2)} ({alertSub.frequency})
                  </p>
                </div>
              </div>

              <button 
                id={`btn-pay-sub-${alertSub.id}`}
                onClick={() => handleMarkAsPaid(alertSub)}
                className="bg-emerald-500 hover:bg-emerald-600 text-black px-3 py-1.5 rounded-lg font-bold font-mono text-[10px] self-start sm:self-center transition-colors shrink-0 flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> MARK PAID
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Add Subscription Form Drawer */}
      <AnimatePresence>
        {showAddForm && (
          <motion.form 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={handleSubmit}
            className="bg-zinc-950 border border-zinc-800 p-4 rounded-xl space-y-4 overflow-hidden"
            id="recurring-bill-builder"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[10px] font-mono text-zinc-400 uppercase">Subscription Name</label>
                <input 
                  type="text" 
                  required
                  placeholder="e.g. Netflix, Gym, AWS, Amex Annual Fee"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 px-3 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase">Cost Base</label>
                  <input 
                    type="number" 
                    step="0.01"
                    required
                    placeholder="9.99"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 px-3 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase">Currency</label>
                  <select 
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 px-3 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                  >
                    {STABLE_CURRENCIES.map(curr => (
                      <option key={curr.code} value={curr.code}>{curr.code}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase">Billing Cycle</label>
                  <select 
                    value={frequency}
                    onChange={(e) => setFrequency(e.target.value as BillingFrequency)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 px-3 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="weekly">Weekly Payment</option>
                    <option value="monthly">Monthly Cycle</option>
                    <option value="annually">Annual Fee Reminder</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase">Category</label>
                  <select 
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 px-3 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Subscriptions">Software / Subscriptions</option>
                    <option value="Utilities & Bills">Utilities & Rent</option>
                    <option value="Entertainment">Clubs & Entertainment</option>
                    <option value="Healthcare">Gyms & Wellness</option>
                    <option value="Other">Miscellaneous Fees</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase">Next Due Date</label>
                  <input 
                    type="date" 
                    required
                    value={nextDueDate}
                    onChange={(e) => setNextDueDate(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 px-3 text-xs text-zinc-150 focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-zinc-400 uppercase">Pre-alert Window</label>
                  <select 
                    value={alertDaysBefore}
                    onChange={(e) => setAlertDaysBefore(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-lg py-2 px-3 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="1">1 day remaining</option>
                    <option value="3">3 days remaining</option>
                    <option value="5">5 days remaining</option>
                    <option value="7">1 week remaining</option>
                    <option value="14">2 weeks remaining</option>
                  </select>
                </div>
              </div>
            </div>

            <button 
              type="submit"
              className="w-full bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-xs py-2.5 rounded-lg flex items-center justify-center gap-1.5"
            >
              Save Subscription Plan <Check className="w-4 h-4" />
            </button>
          </motion.form>
        )}
      </AnimatePresence>

      {/* All Subscriptions Lists */}
      <div className="space-y-2">
        <h4 className="text-xs font-mono text-zinc-500 tracking-wider">CONTRACT REGISTRAR</h4>
        
        {subscriptions.length === 0 ? (
          <p className="text-xs text-zinc-500 text-center font-mono py-4">No active schedules registered.</p>
        ) : (
          <div className="divide-y divide-zinc-950 bg-zinc-950/40 border border-zinc-800/80 rounded-xl overflow-hidden shadow-xs">
            {subscriptions.map(sub => (
              <div key={sub.id} className="flex justify-between items-center px-4 py-3 group hover:bg-zinc-950 transition-colors">
                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-zinc-500" /> {sub.name}
                  </h5>
                  <p className="text-[10px] text-zinc-450 font-mono">
                    {sub.currency} {sub.amount.toFixed(2)} • {sub.frequency.toUpperCase()} • DUE: {sub.nextDueDate}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => handleMarkAsPaid(sub)}
                    className="p-1 px-1.5 hover:bg-emerald-500/10 text-zinc-600 hover:text-emerald-400 rounded-md font-bold text-[10px] font-mono border border-transparent hover:border-emerald-500/20 transition-all flex items-center gap-1"
                    title="Mark paid & advance cycle"
                  >
                    <RefreshCw className="w-3 h-3" /> Pay Cycle
                  </button>
                  <button 
                    onClick={() => onRemoveSubscription(sub.id)}
                    className="p-1 text-zinc-600 hover:text-red-400 rounded hover:bg-red-500/5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
