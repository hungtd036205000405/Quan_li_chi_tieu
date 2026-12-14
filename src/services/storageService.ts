import { createDefaultFinanceState } from '../data/defaultData';
import type { FinanceState, Transaction } from '../types/finance';
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

const STORAGE_KEY = 'student_finance_state_v1';
const DEFAULT_USER_ID = 'default_student';

/**
 * Storage layer:
 * - When Supabase is configured (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`),
 *   reads and writes directly to Supabase PostgreSQL (`student_finance_states` + `transactions`).
 * - Falls back to localStorage only when Supabase is not configured.
 */
export async function loadFinanceState(): Promise<{
  state: FinanceState;
  source: 'localStorage' | 'supabase';
}> {
  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured) {
    const [{ data: stateRow, error: stateErr }, { data: txRows, error: txErr }] =
      await Promise.all([
        supabase
          .from('student_finance_states')
          .select('payload')
          .eq('user_id', DEFAULT_USER_ID)
          .maybeSingle(),
        supabase
          .from('transactions')
          .select('*')
          .eq('user_id', DEFAULT_USER_ID)
          .order('date', { ascending: false })
          .limit(500),
      ]);

    const baseState =
      !stateErr && stateRow?.payload
        ? mergeWithDefaults(stateRow.payload as Partial<FinanceState>)
        : createDefaultFinanceState();

    if (!stateErr && !stateRow?.payload) {
      await supabase.from('student_finance_states').upsert({
        user_id: DEFAULT_USER_ID,
        payload: baseState,
        updated_at: new Date().toISOString(),
      });
    }

    if (!txErr && Array.isArray(txRows)) {
      const dbTransactions: Transaction[] = txRows.map((row) => ({
        id: String(row.id),
        title: String(row.title),
        amount: Number(row.amount),
        type: row.type === 'income' ? 'income' : 'expense',
        category: String(row.category) as Transaction['category'],
        date: String(row.date),
        note: row.note ? String(row.note) : undefined,
        source: (row.source as Transaction['source']) ?? 'manual',
        externalRef: row.external_ref ? String(row.external_ref) : undefined,
        createdAt: String(row.created_at ?? new Date().toISOString()),
      }));
      baseState.transactions = dbTransactions;
    }

    return { state: baseState, source: 'supabase' };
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
  const supabase = getSupabaseClient();
  if (supabase && isSupabaseConfigured) {
    const { error } = await supabase.from('student_finance_states').upsert({
      user_id: DEFAULT_USER_ID,
      payload: { ...state, transactions: [] },
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.error('Failed to save state to Supabase:', error);
    }
    return;
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save to localStorage:', err);
  }
}

export async function upsertTransactionToDB(tx: Transaction): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) return;

  const { error } = await supabase.from('transactions').upsert({
    id: tx.id,
    user_id: DEFAULT_USER_ID,
    title: tx.title,
    amount: tx.amount,
    type: tx.type,
    category: tx.category,
    date: tx.date,
    note: tx.note ?? null,
    source: tx.source ?? 'manual',
    external_ref: tx.externalRef ?? null,
    created_at: tx.createdAt,
  });
  if (error) {
    console.error('Failed to upsert transaction to Supabase:', error);
  }
}

export async function deleteTransactionFromDB(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !isSupabaseConfigured) return;

  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', id)
    .eq('user_id', DEFAULT_USER_ID);
  if (error) {
    console.error('Failed to delete transaction from Supabase:', error);
  }
}

export function resetFinanceStorage(): FinanceState {
  const fresh = createDefaultFinanceState();
  if (!isSupabaseConfigured) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
  return fresh;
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
