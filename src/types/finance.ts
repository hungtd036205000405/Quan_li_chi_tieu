export type TransactionType = 'income' | 'expense';

export type IncomeCategory = 'Bố mẹ gửi' | 'Gia sư' | 'Thu nhập khác';

export type ExpenseCategory =
  | 'Ăn uống'
  | 'Tiền điện'
  | 'Xăng xe'
  | 'Mua sắm'
  | 'Học tập'
  | 'Giải trí'
  | 'Y tế'
  | 'Chi phí khác';

export type TransactionCategory = IncomeCategory | ExpenseCategory;

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  date: string; // YYYY-MM-DD
  note?: string;
  createdAt: string;
  recurringId?: string;
  isSample?: boolean;
  source?: 'manual' | 'viettel_money' | 'recurring';
  externalRef?: string;
}

export interface Budget {
  id: string;
  label: string;
  categories: ExpenseCategory[];
  limit: number;
  /** Optional prior spending already used before app tracking began, keyed by YYYY-MM */
  priorSpentByMonth?: Record<string, number>;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  note?: string;
  createdAt: string;
}

export interface SavingsTransaction {
  id: string;
  goalId: string;
  type: 'deposit' | 'withdraw';
  amount: number;
  date: string; // YYYY-MM-DD
  note?: string;
  /**
   * True when transferring cash from/to the bank balance.
   * False for initial existing assets (e.g. 1 chỉ vàng already owned).
   */
  affectsBankBalance: boolean;
  createdAt: string;
}

export interface RecurringIncome {
  id: string;
  title: string;
  category: IncomeCategory;
  amount: number;
  dayOfMonth: number;
  enabled: boolean;
  lastConfirmedMonth?: string; // YYYY-MM
  note?: string;
}

export interface UserSettings {
  name: string;
  university: string;
  initialBankBalance: number;
  defaultParentSupport: number;
  defaultTutorIncome: number;
  budgetStartDay: number;
  monthlyExpenseAlertLimit: number;
  dailyExpenseLimit: number;
  theme: 'light' | 'dark';
}

export interface FinanceState {
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  savingsTransactions: SavingsTransaction[];
  recurringIncomes: RecurringIncome[];
  settings: UserSettings;
}

export type NavTab =
  | 'dashboard'
  | 'transactions'
  | 'budgets'
  | 'savings'
  | 'analytics'
  | 'settings';
