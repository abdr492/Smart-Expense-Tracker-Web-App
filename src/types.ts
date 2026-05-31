/**
 * Type declarations for the Smart Expense Tracker App
 */

export interface Expense {
  id: string;
  amount: number;
  currency: string;   // Currency of original transaction (e.g. USD, EUR)
  category: string;   // Category name
  merchant: string;   // Store or contractor
  description: string;// Detailed description
  date: string;       // ISO date (YYYY-MM-DD)
  isSyncedBank: boolean; // True if loaded from bank, false if manual or OCR scanned
  bankName?: string;  // Associated bank name if linked
  createdAt?: string; // Optional database insert time
}

export type BillingFrequency = 'weekly' | 'monthly' | 'annually';

export interface Subscription {
  id: string;
  name: string;
  amount: number;
  currency: string;
  frequency: BillingFrequency;
  category: string;
  nextDueDate: string;       // ISO date (YYYY-MM-DD)
  alertDaysBefore: number;   // Days before to trigger warning
  isActive: boolean;
  createdAt?: string;
}

export interface UserProfile {
  userId: string;
  email: string;
  currency: string;          // Selected home base currency for dashboard conversions (e.g., USD, EUR)
  customCategories: string[]; // List of user's active categories
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountType: string;       // "Salary Account", "Credit Card", "Digital Wallet"
  last4: string;
  balance: number;
  currency: string;
  isLinked: boolean;
  lastSynced?: string;       // ISO string or empty
}

export interface Currency {
  code: string;
  name: string;
  symbol: string;
  rateToUSD: number; // For multi-currency calculation. USD is 1.0. EUR might be 0.92, GBP 0.79, etc.
}

export const STABLE_CURRENCIES: Currency[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', rateToUSD: 1.0 },
  { code: 'EUR', name: 'Euro', symbol: '€', rateToUSD: 0.92 },
  { code: 'GBP', name: 'British Pound', symbol: '£', rateToUSD: 0.79 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', rateToUSD: 156.4 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', rateToUSD: 1.51 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'SR', rateToUSD: 3.75 },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED', rateToUSD: 3.67 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', rateToUSD: 83.3 }
];

export const DEFAULT_CATEGORIES = [
  'Food & Dining',
  'Shopping',
  'Utilities & Bills',
  'Travel & Transport',
  'Entertainment',
  'Healthcare',
  'Subscriptions',
  'Salary/Income',
  'Education',
  'Other'
];
