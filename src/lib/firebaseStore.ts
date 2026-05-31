import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, signOut as fbSignOut, User } from 'firebase/auth';
import { getFirestore, doc, collection, getDoc, getDocs, setDoc, deleteDoc, serverTimestamp, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { Expense, Subscription, UserProfile } from '../types';

// Detect if Firebase setup has been completed with real credentials
export const isFirebaseEnabled = 
  firebaseConfig.apiKey && 
  !firebaseConfig.apiKey.includes('placeholder-api-key') &&
  firebaseConfig.projectId !== 'placeholder-project';

let app;
let db: any = null;
let auth: any = null;
let provider: any = null;

if (isFirebaseEnabled) {
  try {
    const apps = getApps();
    if (apps.length === 0) {
      app = initializeApp(firebaseConfig);
    } else {
      app = apps[0];
    }
    db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
    auth = getAuth(app);
    provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    console.log("Firebase initialized successfully with config:", firebaseConfig.projectId);
  } catch (err) {
    console.warn("Failed to initialize Firebase SDK:", err);
  }
} else {
  console.log("Running in offline-first / LocalStorage-only mode since Firebase is not yet provisioned.");
}

// Error Handler conformant to Pillar 3 & Section 3 Guidelines
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid || 'offline-user',
      email: auth?.currentUser?.email || null,
      emailVerified: auth?.currentUser?.emailVerified || null,
      isAnonymous: auth?.currentUser?.isAnonymous || null,
      tenantId: auth?.currentUser?.tenantId || null,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validation helper for connections (from the skill)
export async function testFirestoreConnection() {
  if (!isFirebaseEnabled || !db) return false;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    console.warn("Connection test failed or offline:", error);
    return false;
  }
}

// --- Auth Interface ---
export async function loginWithGoogle(): Promise<User | null> {
  if (!isFirebaseEnabled || !auth || !provider) {
    throw new Error("Firebase Auth is not enabled. Please configure Firebase.");
  }
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (err) {
    console.error("Login failed:", err);
    throw err;
  }
}

export async function signOutUser(): Promise<void> {
  if (isFirebaseEnabled && auth) {
    await fbSignOut(auth);
  }
}

export function getAuthInstance() {
  return auth;
}

// --- Local Storage Fallbacks and Cache Keys ---
const L_USER_PROFILE = 'set_profile';
const L_EXPENSES = 'set_expenses';
const L_SUBSCRIPTIONS = 'set_subscriptions';

// --- User Profile Functions ---
export async function saveUserProfile(userId: string, profile: Partial<UserProfile>): Promise<void> {
  const localProfile: UserProfile = {
    userId,
    email: profile.email || '',
    currency: profile.currency || 'USD',
    customCategories: profile.customCategories || []
  };
  localStorage.setItem(`${L_USER_PROFILE}_${userId}`, JSON.stringify(localProfile));

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}`;
    try {
      await setDoc(doc(db, 'users', userId), {
        ...localProfile,
        updatedAt: new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, p);
    }
  }
}

export async function loadUserProfile(userId: string): Promise<UserProfile> {
  // Try local storage cache first
  const cached = localStorage.getItem(`${L_USER_PROFILE}_${userId}`);
  if (cached) {
    return JSON.parse(cached);
  }

  const defaultProfile: UserProfile = {
    userId,
    email: '',
    currency: 'USD',
    customCategories: []
  };

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}`;
    try {
      const docSnap = await getDoc(doc(db, 'users', userId));
      if (docSnap.exists()) {
        const data = docSnap.data() as UserProfile;
        localStorage.setItem(`${L_USER_PROFILE}_${userId}`, JSON.stringify(data));
        return data;
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, p);
    }
  }

  // Save and return default if nothing found
  await saveUserProfile(userId, defaultProfile);
  return defaultProfile;
}

// --- Expense Management ---
export async function loadExpenses(userId: string): Promise<Expense[]> {
  const localKey = `${L_EXPENSES}_${userId}`;
  const localData = localStorage.getItem(localKey);
  const localExpenses: Expense[] = localData ? JSON.parse(localData) : [];

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}/expenses`;
    try {
      const qSnap = await getDocs(collection(db, 'users', userId, 'expenses'));
      const fbExpenses: Expense[] = [];
      qSnap.forEach((docRef) => {
        fbExpenses.push({ id: docRef.id, ...docRef.data() } as Expense);
      });

      // Simple merge: keep the newest or local-first
      // Store back to local
      localStorage.setItem(localKey, JSON.stringify(fbExpenses));
      return fbExpenses;
    } catch (err) {
      // If offline or rule blocked, gracefully return local storage
      console.warn("Firestore fetch failed, falling back to offline Cache:", err);
      return localExpenses;
    }
  }

  return localExpenses;
}

export async function saveExpense(userId: string, expense: Expense): Promise<void> {
  const localKey = `${L_EXPENSES}_${userId}`;
  const localData = localStorage.getItem(localKey);
  let localExpenses: Expense[] = localData ? JSON.parse(localData) : [];
  
  // Update or insert
  const idx = localExpenses.findIndex(e => e.id === expense.id);
  if (idx > -1) {
    localExpenses[idx] = expense;
  } else {
    localExpenses.push(expense);
  }
  localStorage.setItem(localKey, JSON.stringify(localExpenses));

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}/expenses/${expense.id}`;
    try {
      await setDoc(doc(db, 'users', userId, 'expenses', expense.id), {
        ...expense,
        createdAt: expense.createdAt || new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, p);
    }
  }
}

export async function removeExpense(userId: string, expenseId: string): Promise<void> {
  const localKey = `${L_EXPENSES}_${userId}`;
  const localData = localStorage.getItem(localKey);
  if (localData) {
    const localExpenses: Expense[] = JSON.parse(localData);
    const filtered = localExpenses.filter(e => e.id !== expenseId);
    localStorage.setItem(localKey, JSON.stringify(filtered));
  }

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}/expenses/${expenseId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'expenses', expenseId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, p);
    }
  }
}

// --- Subscription Management ---
export async function loadSubscriptions(userId: string): Promise<Subscription[]> {
  const localKey = `${L_SUBSCRIPTIONS}_${userId}`;
  const localData = localStorage.getItem(localKey);
  const localSubs: Subscription[] = localData ? JSON.parse(localData) : [];

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}/subscriptions`;
    try {
      const qSnap = await getDocs(collection(db, 'users', userId, 'subscriptions'));
      const fbSubs: Subscription[] = [];
      qSnap.forEach((docRef) => {
        fbSubs.push({ id: docRef.id, ...docRef.data() } as Subscription);
      });

      localStorage.setItem(localKey, JSON.stringify(fbSubs));
      return fbSubs;
    } catch (err) {
      console.warn("Firestore Subscriptions fetch failed, falling back to offline Cache:", err);
      return localSubs;
    }
  }
  return localSubs;
}

export async function saveSubscription(userId: string, sub: Subscription): Promise<void> {
  const localKey = `${L_SUBSCRIPTIONS}_${userId}`;
  const localData = localStorage.getItem(localKey);
  let localSubs: Subscription[] = localData ? JSON.parse(localData) : [];

  const idx = localSubs.findIndex(s => s.id === sub.id);
  if (idx > -1) {
    localSubs[idx] = sub;
  } else {
    localSubs.push(sub);
  }
  localStorage.setItem(localKey, JSON.stringify(localSubs));

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}/subscriptions/${sub.id}`;
    try {
      await setDoc(doc(db, 'users', userId, 'subscriptions', sub.id), {
        ...sub,
        createdAt: sub.createdAt || new Date().toISOString()
      }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, p);
    }
  }
}

export async function removeSubscription(userId: string, subId: string): Promise<void> {
  const localKey = `${L_SUBSCRIPTIONS}_${userId}`;
  const localData = localStorage.getItem(localKey);
  if (localData) {
    const localSubs: Subscription[] = JSON.parse(localData);
    const filtered = localSubs.filter(s => s.id !== subId);
    localStorage.setItem(localKey, JSON.stringify(filtered));
  }

  if (isFirebaseEnabled && db) {
    const p = `users/${userId}/subscriptions/${subId}`;
    try {
      await deleteDoc(doc(db, 'users', userId, 'subscriptions', subId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, p);
    }
  }
}

// Method to bulk upload offline local entries to Firestore when connection is ready
export async function syncOfflineDataToCloud(userId: string): Promise<{ expensesSynced: number, subsSynced: number }> {
  if (!isFirebaseEnabled || !db) return { expensesSynced: 0, subsSynced: 0 };

  const expensesKey = `${L_EXPENSES}_${userId}`;
  const subsKey = `${L_SUBSCRIPTIONS}_${userId}`;

  const localExpenses: Expense[] = JSON.parse(localStorage.getItem(expensesKey) || '[]');
  const localSubs: Subscription[] = JSON.parse(localStorage.getItem(subsKey) || '[]');

  let expensesSyncedCount = 0;
  let subsSyncedCount = 0;

  for (const exp of localExpenses) {
    try {
      await setDoc(doc(db, 'users', userId, 'expenses', exp.id), exp, { merge: true });
      expensesSyncedCount++;
    } catch (e) {
      console.error("Failed syncing expense id:", exp.id, e);
    }
  }

  for (const sub of localSubs) {
    try {
      await setDoc(doc(db, 'users', userId, 'subscriptions', sub.id), sub, { merge: true });
      subsSyncedCount++;
    } catch (e) {
      console.error("Failed syncing subscription id:", sub.id, e);
    }
  }

  return { expensesSynced: expensesSyncedCount, subsSynced: subsSyncedCount };
}
