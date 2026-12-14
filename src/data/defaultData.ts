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
  'Ăn uống': '#10b981', // emerald-500
  'Tiền điện': '#f59e0b', // amber-500
  'Xăng xe': '#3b82f6', // blue-500
  'Mua sắm': '#ec4899', // pink-500
  'Học tập': '#8b5cf6', // violet-500
  'Giải trí': '#06b6d4', // cyan-500
  'Y tế': '#ef4444', // red-500
  'Chi phí khác': '#64748b', // slate-500
  'Bố mẹ gửi': '#10b981',
  'Gia sư': '#14b8a6',
  'Thu nhập khác': '#84cc16',
};

export function createDefaultFinanceState(): FinanceState {
  const now = new Date();
  const currentMonth = getMonthKey(now);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const todayDay = Math.min(now.getDate(), 28);
  const padDay = (d: number) => String(Math.max(1, Math.min(d, todayDay))).padStart(2, '0');

  return {
    settings: {
      name: 'Sinh viên',
      university: 'Đại học',
      initialBankBalance: 6_000_000, // 6.000.000đ tiền mặt trong tài khoản bank
      defaultParentSupport: 3_000_000,
      defaultTutorIncome: 4_000_000,
      budgetStartDay: 1,
      monthlyExpenseAlertLimit: 2_800_000,
      theme: 'light',
    },
    budgets: [
      {
        id: 'budget_food',
        label: 'Ăn uống',
        categories: ['Ăn uống'],
        limit: 2_100_000,
      },
      {
        id: 'budget_electric',
        label: 'Tiền điện',
        categories: ['Tiền điện'],
        limit: 200_000,
      },
      {
        id: 'budget_misc',
        label: 'Xăng xe, mua sắm, phát sinh',
        categories: ['Xăng xe', 'Mua sắm', 'Chi phí khác'],
        limit: 500_000,
      },
    ],
    transactions: [
      {
        id: 'sample_inc_1',
        title: 'Tiền bố mẹ gửi tháng này (Mẫu)',
        amount: 3_000_000,
        type: 'income',
        category: 'Bố mẹ gửi',
        date: `${year}-${month}-${padDay(5)}`,
        note: 'Dữ liệu mẫu minh họa — bạn có thể sửa hoặc xóa',
        createdAt: `${currentMonth}-05T08:00:00.000Z`,
        isSample: true,
      },
      {
        id: 'sample_inc_2',
        title: 'Lương đi gia sư (Mẫu)',
        amount: 4_000_000,
        type: 'income',
        category: 'Gia sư',
        date: `${year}-${month}-${padDay(10)}`,
        note: 'Dữ liệu mẫu minh họa — bạn có thể sửa hoặc xóa',
        createdAt: `${currentMonth}-10T18:00:00.000Z`,
        isSample: true,
      },
      {
        id: 'sample_exp_1',
        title: 'Tiền cơm ký túc xá 70k/ngày (Mẫu)',
        amount: 2_100_000,
        type: 'expense',
        category: 'Ăn uống',
        date: `${year}-${month}-${padDay(12)}`,
        note: '2 bữa/ngày × 30 ngày (dữ liệu mẫu)',
        createdAt: `${currentMonth}-12T12:00:00.000Z`,
        isSample: true,
      },
      {
        id: 'sample_exp_2',
        title: 'Tiền điện ký túc xá (Mẫu)',
        amount: 200_000,
        type: 'expense',
        category: 'Tiền điện',
        date: `${year}-${month}-${padDay(11)}`,
        note: 'Chi phí cố định hàng tháng (dữ liệu mẫu)',
        createdAt: `${currentMonth}-11T09:00:00.000Z`,
        isSample: true,
      },
      {
        id: 'sample_exp_3',
        title: 'Xăng xe & chi phí phát sinh (Mẫu)',
        amount: 500_000,
        type: 'expense',
        category: 'Chi phí khác',
        date: `${year}-${month}-${padDay(13)}`,
        note: 'Ngân sách linh hoạt (dữ liệu mẫu)',
        createdAt: `${currentMonth}-13T15:00:00.000Z`,
        isSample: true,
      },
    ],
    savingsGoals: [
      {
        id: 'goal_gold',
        name: 'Tài sản tích lũy (1 chỉ vàng)',
        targetAmount: 20_000_000,
        note: 'Quy đổi 1 chỉ vàng hiện có (~13.500.000đ) — mục tiêu đạt 20 triệu',
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
      {
        id: 'goal_laptop',
        name: 'Mua laptop học tập',
        targetAmount: 18_000_000,
        note: 'Tiết kiệm nâng cấp laptop phục vụ học tập & làm việc',
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
      {
        id: 'goal_emergency',
        name: 'Quỹ dự phòng cá nhân',
        targetAmount: 10_000_000,
        note: 'Dự phòng y tế, việc gấp của sinh viên',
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
        note: 'Số dư ban đầu: 1 chỉ vàng (13.500.000đ)',
        affectsBankBalance: false,
        createdAt: `${currentMonth}-01T08:00:00.000Z`,
      },
    ],
    recurringIncomes: [
      {
        id: 'rec_parents',
        title: 'Tiền bố mẹ gửi hàng tháng',
        category: 'Bố mẹ gửi',
        amount: 3_000_000,
        dayOfMonth: 5,
        enabled: true,
        note: 'Trợ cấp cố định hàng tháng từ gia đình',
      },
      {
        id: 'rec_tutor',
        title: 'Tiền đi gia sư',
        category: 'Gia sư',
        amount: 4_000_000,
        dayOfMonth: 15,
        enabled: true,
        note: 'Thu nhập dạy thêm hàng tháng',
      },
    ],
  };
}
