import type {
  Budget,
  FinanceState,
  RecurringIncome,
  SavingsTransaction,
  Transaction,
} from '../types/finance';
import { getMonthKey, getRecentMonths } from './utils';

export type BudgetAlertLevel = 'normal' | 'warning_low' | 'warning_high' | 'exceeded';

export interface BudgetStatus {
  budget: Budget;
  spent: number;
  remaining: number;
  percent: number;
  level: BudgetAlertLevel;
  labelText: string;
}

export interface MonthlySummary {
  monthKey: string;
  income: number;
  expense: number;
  netSaved: number;
  depositedToSavings: number;
}

export function getBudgetAlertLevel(percent: number): {
  level: BudgetAlertLevel;
  labelText: string;
} {
  if (percent > 100) {
    return { level: 'exceeded', labelText: 'Đã vượt ngân sách' };
  }
  if (percent > 90) {
    return { level: 'warning_high', labelText: 'Cảnh báo' };
  }
  if (percent >= 70) {
    return { level: 'warning_low', labelText: 'Sắp hết ngân sách' };
  }
  return { level: 'normal', labelText: 'Bình thường' };
}

export function calculateOverallBalances(state: FinanceState) {
  let allTimeIncome = 0;
  let allTimeExpense = 0;

  for (const tx of state.transactions) {
    if (tx.type === 'income') {
      allTimeIncome += tx.amount;
    } else {
      allTimeExpense += tx.amount;
    }
  }

  let totalSavings = 0;
  let netBankTransferredToSavings = 0;

  for (const st of state.savingsTransactions) {
    const delta = st.type === 'deposit' ? st.amount : -st.amount;
    totalSavings += delta;
    if (st.affectsBankBalance) {
      netBankTransferredToSavings += delta;
    }
  }

  const currentBankBalance =
    state.settings.initialBankBalance +
    allTimeIncome -
    allTimeExpense -
    netBankTransferredToSavings;

  const totalNetWorth = currentBankBalance + totalSavings;

  return {
    allTimeIncome,
    allTimeExpense,
    totalSavings,
    netBankTransferredToSavings,
    currentBankBalance,
    totalNetWorth,
  };
}

export function calculateMonthSummary(
  state: FinanceState,
  monthKey: string
): MonthlySummary {
  let income = 0;
  let expense = 0;

  for (const tx of state.transactions) {
    if (getMonthKey(tx.date) !== monthKey) continue;
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expense += tx.amount;
    }
  }

  let depositedToSavings = 0;
  for (const st of state.savingsTransactions) {
    if (getMonthKey(st.date) !== monthKey) continue;
    depositedToSavings += st.type === 'deposit' ? st.amount : -st.amount;
  }

  return {
    monthKey,
    income,
    expense,
    netSaved: income - expense,
    depositedToSavings,
  };
}

export function calculateBudgetStatuses(
  budgets: Budget[],
  transactions: Transaction[],
  monthKey: string
): BudgetStatus[] {
  const monthExpenses = transactions.filter(
    (tx) => tx.type === 'expense' && getMonthKey(tx.date) === monthKey
  );

  return budgets.map((budget) => {
    const txSpent = monthExpenses
      .filter((tx) => budget.categories.includes(tx.category as never))
      .reduce((sum, tx) => sum + tx.amount, 0);
    const priorSpent = budget.priorSpentByMonth?.[monthKey] ?? 0;
    const spent = txSpent + priorSpent;

    const remaining = budget.limit - spent;
    const percent = budget.limit > 0 ? (spent / budget.limit) * 100 : spent > 0 ? 100 : 0;
    const { level, labelText } = getBudgetAlertLevel(percent);

    return {
      budget,
      spent,
      remaining,
      percent,
      level,
      labelText,
    };
  });
}

export function getGoalBalance(
  goalId: string,
  savingsTransactions: SavingsTransaction[]
): number {
  return savingsTransactions
    .filter((st) => st.goalId === goalId)
    .reduce((sum, st) => sum + (st.type === 'deposit' ? st.amount : -st.amount), 0);
}

export function getAvailableMonths(
  transactions: Transaction[],
  currentMonthKey: string
): string[] {
  const set = new Set<string>(getRecentMonths(currentMonthKey, 6));
  for (const tx of transactions) {
    set.add(getMonthKey(tx.date));
  }
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}

export function getExpenseByCategory(
  transactions: Transaction[],
  monthKey: string
): Array<{ name: string; value: number }> {
  const map = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || getMonthKey(tx.date) !== monthKey) continue;
    map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
  }
  return Array.from(map.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
}

export function getDueRecurringIncomes(
  recurringIncomes: RecurringIncome[],
  today: Date = new Date()
): RecurringIncome[] {
  const currentMonth = getMonthKey(today);

  return recurringIncomes.filter(
    (item) => item.enabled && item.lastConfirmedMonth !== currentMonth
  );
}

export function exportTransactionsToCSV(transactions: Transaction[]): string {
  const headers = ['Ngày', 'Tên giao dịch', 'Loại', 'Danh mục', 'Số tiền (VNĐ)', 'Ghi chú'];
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date));

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = sorted.map((tx) => [
    tx.date,
    tx.title,
    tx.type === 'income' ? 'Thu nhập' : 'Chi tiêu',
    tx.category,
    tx.amount,
    tx.note ?? '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCell).join(','))
    .join('\r\n');

  // UTF-8 BOM for proper Vietnamese rendering in Excel
  return '\uFEFF' + csvContent;
}
