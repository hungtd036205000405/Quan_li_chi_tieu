import { createDefaultFinanceState } from '../data/defaultData';
import type { FinanceState } from '../types/finance';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const STORAGE_KEY = 'student_finance_state_v1';

/**
 * Storage abstraction layer.
 * Currently persists to localStorage and syncs with Supabase when configured
 * (via `student_finance_states` table or normalized tables).
 */
export async function loadFinanceState(): Promise<{
  state: FinanceState;
  source: 'localStorage' | 'supabase';
}> {
  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured) {
    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id ?? 'default_student';
      const { data, error } = await supabase
        .from('student_finance_states')
        .select('payload')
        .eq('user_id', userId)
        .maybeSingle();
      if (!error && data?.payload) {
        return {
          state: mergeWithDefaults(data.payload as Partial<FinanceState>),
          source: 'supabase',
        };
      }
    } catch {
      // Fallback gracefully to localStorage
    }
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const defaults = createDefaultFinanceState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
      return { state: defaults, source: 'localStorage' };
    }
    const parsed = JSON.parse(raw) as Partial<FinanceState>;
    return { state: mergeWithDefaults(parsed), source: 'localStorage' };
  } catch {
    const defaults = createDefaultFinanceState();
    return { state: defaults, source: 'localStorage' };
  }
}

export async function saveFinanceState(state: FinanceState): Promise<void> {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
  }

  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured) {
    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData?.user?.id ?? 'default_student';
      await supabase.from('student_finance_states').upsert({
        user_id: userId,
        payload: state,
        updated_at: new Date().toISOString(),
      });
    } catch {
      // Keep localStorage as reliable primary cache
    }
  }
}

export function resetFinanceStorage(): FinanceState {
  const fresh = createDefaultFinanceState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

export function clearAllTransactionsKeepAssets(current: FinanceState): FinanceState {
  const next: FinanceState = {
    ...current,
    transactions: [],
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

function mergeWithDefaults(partial: Partial<FinanceState>): FinanceState {
  const defaults = createDefaultFinanceState();
  return {
    transactions: Array.isArray(partial.transactions)
      ? partial.transactions
      : defaults.transactions,
    budgets: Array.isArray(partial.budgets) ? partial.budgets : defaults.budgets,
    savingsGoals: Array.isArray(partial.savingsGoals)
      ? partial.savingsGoals
      : defaults.savingsGoals,
    savingsTransactions: Array.isArray(partial.savingsTransactions)
      ? partial.savingsTransactions
      : defaults.savingsTransactions,
    recurringIncomes: Array.isArray(partial.recurringIncomes)
      ? partial.recurringIncomes
      : defaults.recurringIncomes,
    settings: {
      ...defaults.settings,
      ...(partial.settings ?? {}),
    },
  };
}
