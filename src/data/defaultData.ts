import type {
  ExpenseCategory,
  FinanceState,
  IncomeCategory,
} from '../types/finance';
import { getMonthKey } from '../lib/utils';

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'Bố mẹ gửi',
  'Gia sư',
  'Thu nhập khác',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Ăn uống',
  'Tiền điện',
  'Xăng xe',
  'Mua sắm',
  'Học tập',
  'Giải trí',
  'Y tế',
  'Chi phí khác',
];

export const CATEGORY_COLORS: Record<string, string> = {
  'Ăn uống': '#10b981',
  'Tiền điện': '#f59e0b',
  'Xăng xe': '#3b82f6',
  'Mua sắm': '#ec4899',
  'Học tập': '#8b5cf6',
  'Giải trí': '#06b6d4',
  'Y tế': '#ef4444',
  'Chi phí khác': '#64748b',
  'Bố mẹ gửi': '#10b981',
  'Gia sư': '#14b8a6',
  'Thu nhập khác': '#84cc16',
};

export function createDefaultFinanceState(): FinanceState {
  const now = new Date();
  const currentMonth = getMonthKey(now);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');

  return {
    settings: {
      name: 'Sinh viên',
      university: 'Đại học',
      initialBankBalance: 800_000, // 800.000đ trong tài khoản ngân hàng hiện tại
      defaultParentSupport: 3_000_000,
      defaultTutorIncome: 4_300_000,
      budgetStartDay: 1,
      monthlyExpenseAlertLimit: 2_800_000,
      dailyExpenseLimit: 70_000, // Hạn mức chi tiêu mỗi ngày 70.000đ
      theme: 'light',
    },
    budgets: [
      {
        id: 'budget_food',
        label: 'Ăn uống',
        categories: ['Ăn uống'],
        limit: 2_100_000,
        priorSpentByMonth: { '2026-12': 1_500_000 },
      },
      {
        id: 'budget_electric',
        label: 'Tiền điện',
        categories: ['Tiền điện'],
        limit: 200_000,
        priorSpentByMonth: { '2026-12': 200_000 },
      },
      {
        id: 'budget_misc',
        label: 'Xăng xe, mua sắm, phát sinh',
        categories: ['Xăng xe', 'Mua sắm', 'Chi phí khác'],
        limit: 500_000,
        priorSpentByMonth: { '2026-12': 300_000 },
      },
    ],
    transactions: [],
    savingsGoals: [
      {
        id: 'goal_gold',
        name: 'Vàng 9999 tích lũy (1 chỉ)',
        targetAmount: 20_000_000,
        note: '1 chỉ vàng 9999 quy đổi hiện tại ~13.500.000đ',
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
      {
        id: 'goal_savings',
        name: 'Tiền gửi tiết kiệm',
        targetAmount: 10_000_000,
        note: 'Khoản tiền 6.000.000đ đang gửi tiết kiệm',
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
      {
        id: 'goal_laptop',
        name: 'Mua laptop học tập',
        targetAmount: 18_000_000,
        note: 'Mục tiêu tiết kiệm thêm để nâng cấp laptop',
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
    ],
    savingsTransactions: [
      {
        id: 'sav_init_gold',
        goalId: 'goal_gold',
        type: 'deposit',
        amount: 13_500_000,
        date: `${year}-${month}-01`,
        note: 'Tài sản ban đầu: 1 chỉ vàng 9999 (13.500.000đ)',
        affectsBankBalance: false,
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
      {
        id: 'sav_init_cash',
        goalId: 'goal_savings',
        type: 'deposit',
        amount: 6_000_000,
        date: `${year}-${month}-01`,
        note: 'Số dư ban đầu đang gửi tiết kiệm (6.000.000đ)',
        affectsBankBalance: false,
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
    ],
    recurringIncomes: [
      {
        id: 'rec_tutor',
        title: 'Lương đi gia sư',
        category: 'Gia sư',
        amount: 4_300_000,
        dayOfMonth: 20,
        enabled: true,
        note: 'Nhận vào ngày 20 hàng tháng',
      },
      {
        id: 'rec_parents',
        title: 'Tiền bố mẹ gửi hàng tháng',
        category: 'Bố mẹ gửi',
        amount: 3_000_000,
        dayOfMonth: 5,
        enabled: true,
        lastConfirmedMonth: currentMonth,
        note: 'Đã nhận trong tháng này — tự nhắc lại vào tháng sau',
      },
    ],
  };
}
