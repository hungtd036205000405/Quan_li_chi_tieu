import {
  Wallet,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Calendar,
  FileSpreadsheet,
  GraduationCap,
  Users,
  Flame,
  Sparkles,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import type {
  BudgetStatus,
} from '../lib/financeCalculations';
import {
  calculateMonthSummary,
  getExpenseByCategory,
} from '../lib/financeCalculations';
import {
  formatCompactVND,
  formatMonthLabel,
  formatShortDate,
  formatVND,
  getMonthKey,
  getRecentMonths,
  getTodayISO,
} from '../lib/utils';
import { CategoryIconBadge } from '../lib/categoryIcons';
import { DailySpendingCalendar } from '../components/dashboard/DailySpendingCalendar';
import { CATEGORY_COLORS } from '../data/defaultData';
import type {
  ExpenseCategory,
  FinanceState,
  NavTab,
  RecurringIncome,
  Transaction,
} from '../types/finance';
import { TodaySpendingCard } from '../components/dashboard/TodaySpendingCard';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';

interface DashboardPageProps {
  state: FinanceState;
  selectedMonth: string;
  availableMonths: string[];
  onSelectMonth: (month: string) => void;
  currentBankBalance: number;
  totalSavings: number;
  totalNetWorth: number;
  budgetStatuses: BudgetStatus[];
  dueRecurring: RecurringIncome[];
  onConfirmRecurring: (item: RecurringIncome) => void;
  onNavigate: (tab: NavTab) => void;
  onQuickAdd: () => void;
  onOpenViettelImport: () => void;
  realtimeConnected: boolean;
  onAddCashExpense: (data: {
    title: string;
    amount: number;
    category: ExpenseCategory;
  }) => void;
}

export function DashboardPage({
  state,
  selectedMonth,
  availableMonths,
  onSelectMonth,
  currentBankBalance,
  totalSavings,
  totalNetWorth,
  budgetStatuses,
  dueRecurring,
  onConfirmRecurring,
  onNavigate,
  onQuickAdd,
  onOpenViettelImport,
  realtimeConnected,
  onAddCashExpense,
}: DashboardPageProps) {
  const monthSummary = calculateMonthSummary(state, selectedMonth);

  const monthTransactions = state.transactions.filter(
    (tx) => getMonthKey(tx.date) === selectedMonth
  );
  const parentIncomeMonth = monthTransactions
    .filter((tx) => tx.type === 'income' && tx.category === 'Bố mẹ gửi')
    .reduce((s, tx) => s + tx.amount, 0);
  const tutorIncomeMonth = monthTransactions
    .filter((tx) => tx.type === 'income' && tx.category === 'Gia sư')
    .reduce((s, tx) => s + tx.amount, 0);

  const monthlyAlertLimit = state.settings.monthlyExpenseAlertLimit ?? 2_800_000;
  const isOverMonthlyLimit = monthSummary.expense > monthlyAlertLimit;

  const dailyLimit = state.settings.dailyExpenseLimit ?? 70_000;
  const todayISO = getTodayISO();
  const todayExpenseTotal = state.transactions
    .filter((tx) => tx.type === 'expense' && tx.date === todayISO)
    .reduce((s, tx) => s + tx.amount, 0);
  const isOverDailyLimit = dailyLimit > 0 && todayExpenseTotal > dailyLimit;

  const recent6MonthsData = getRecentMonths(selectedMonth, 6).map((mKey) => {
    const sum = calculateMonthSummary(state, mKey);
    const [, m] = mKey.split('-');
    return {
      name: `T${Number(m)}`,
      fullLabel: formatMonthLabel(mKey),
      'Thu nhập': sum.income,
      'Chi tiêu': sum.expense,
    };
  });

  const categoryBreakdown = getExpenseByCategory(state.transactions, selectedMonth);

  const recentTransactions: Transaction[] = [...state.transactions]
    .filter((tx) => getMonthKey(tx.date) === selectedMonth)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const exceededBudgets = budgetStatuses.filter(
    (b) => b.level === 'exceeded' || b.level === 'warning_high'
  );

  const totalBudgetLimit = budgetStatuses.reduce((s, b) => s + b.budget.limit, 0);
  const totalBudgetSpent = budgetStatuses.reduce((s, b) => s + b.spent, 0);

  return (
    <div className="space-y-6">
      {/* Header & Month Picker */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Tổng quan tài chính
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Xin chào {state.settings.name} — theo dõi thu chi và tiết kiệm thông minh
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={onOpenViettelImport}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <span className="hidden sm:inline">Đồng bộ Viettel Money</span>
            <span className="sm:hidden">Viettel Money</span>
          </Button>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
            <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <select
              value={selectedMonth}
              onChange={(e) => onSelectMonth(e.target.value)}
              aria-label="Chọn tháng"
              className="bg-transparent text-sm font-medium text-slate-800 outline-none dark:text-slate-100 cursor-pointer"
            >
              {availableMonths.map((m) => (
                <option key={m} value={m} className="dark:bg-slate-900">
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Due Recurring Income Notification */}
      {dueRecurring.length > 0 && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                  Khoản thu nhập định kỳ tháng này (chờ xác nhận)
                </h4>
                <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
                  {dueRecurring.map((d) => `${d.title} (dự kiến ngày ${d.dayOfMonth})`).join(', ')} — chỉ cộng vào số dư khi bạn bấm xác nhận đã nhận tiền.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {dueRecurring.map((item) => (
                <Button
                  key={item.id}
                  size="sm"
                  onClick={() => onConfirmRecurring(item)}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Xác nhận {item.category} ({formatCompactVND(item.amount)})
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Daily Expense > 70k Alert */}
      {isOverDailyLimit && (
        <div className="flex flex-col gap-2 rounded-2xl border border-rose-300 bg-rose-50/90 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-rose-800/70 dark:bg-rose-950/40">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-900/60 dark:text-rose-300">
              <Flame className="h-5 w-5" />
            </div>
            <div className="text-sm text-rose-950 dark:text-rose-100">
              <span className="font-semibold">
                Cảnh báo chi tiêu hôm nay vượt {formatVND(dailyLimit)}/ngày:{' '}
              </span>
              Bạn đã tiêu {formatVND(todayExpenseTotal)} hôm nay (vượt{' '}
              {formatVND(todayExpenseTotal - dailyLimit)}).
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate('transactions')}
            className="text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/40"
          >
            Kiểm tra ngay
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Monthly Total Expense > 2.8M Alert */}
      {isOverMonthlyLimit && (
        <div className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/70 dark:bg-amber-950/40">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="text-sm text-amber-950 dark:text-amber-100">
              <span className="font-semibold">
                Cảnh báo chi tiêu vượt {formatVND(monthlyAlertLimit)}/tháng:{' '}
              </span>
              Tháng này bạn đã chi {formatVND(monthSummary.expense)} (vượt{' '}
              {formatVND(monthSummary.expense - monthlyAlertLimit)}).
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate('transactions')}
            className="text-amber-800 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/40"
          >
            Xem chi tiêu
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Budget Alert Banner */}
      {exceededBudgets.length > 0 && (
        <div className="flex flex-col gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-rose-900/60 dark:bg-rose-950/30">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
            <div className="text-sm text-rose-900 dark:text-rose-100">
              <span className="font-semibold">Cảnh báo ngân sách: </span>
              {exceededBudgets
                .map((b) => `${b.budget.label} (${Math.round(b.percent)}%)`)
                .join(', ')}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onNavigate('budgets')}
            className="text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-900/40"
          >
            Kiểm tra ngân sách
            <ArrowRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {/* Executive Net Worth Hero Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-6 text-white shadow-lg dark:from-emerald-700 dark:via-emerald-900 dark:to-slate-900">
        {/* Subtle decorative ambient circles */}
        <div className="pointer-events-none absolute -top-16 -right-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-teal-300/15 blur-2xl" />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-50 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Tổng quan tài sản cá nhân • {formatMonthLabel(selectedMonth)}</span>
            </div>
            <p className="mt-3 text-xs font-medium uppercase tracking-wider text-emerald-100/80">
              Tổng tài sản ròng (Bank + Vàng + Tiết kiệm)
            </p>
            <p className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
              {formatVND(totalNetWorth)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-emerald-50/90">
              <span>
                Tài khoản bank: <strong className="text-white">{formatVND(currentBankBalance)}</strong>
              </span>
              <span className="opacity-50">•</span>
              <span>
                Vàng & Tiết kiệm: <strong className="text-white">{formatVND(totalSavings)}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onQuickAdd}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 shadow-sm transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Ghi giao dịch mới
            </button>
            <button
              type="button"
              onClick={onOpenViettelImport}
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-xs transition-colors hover:bg-white/20 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Đồng bộ Viettel Money
            </button>
          </div>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="relative overflow-hidden">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Tổng số dư hiện tại
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {formatVND(currentBankBalance)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Tổng tài sản: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatVND(totalNetWorth)}</span>
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Tổng thu nhập tháng này
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                +{formatVND(monthSummary.income)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                {formatMonthLabel(selectedMonth)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Tổng chi tiêu tháng này
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400">
                -{formatVND(monthSummary.expense)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Ngân sách: {formatVND(totalBudgetLimit)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <TrendingDown className="h-5 w-5" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Tổng tiền tiết kiệm tháng này
              </p>
              <p
                className={`mt-2 text-2xl font-bold tracking-tight ${
                  monthSummary.netSaved >= 0
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {formatVND(monthSummary.netSaved)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                Quỹ tiết kiệm: <span className="font-semibold">{formatVND(totalSavings)}</span>
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400">
              <PiggyBank className="h-5 w-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Today's Spending: Viettel Money Realtime + Cash Quick Input */}
      <TodaySpendingCard
        transactions={state.transactions}
        realtimeConnected={realtimeConnected}
        dailyLimit={dailyLimit}
        onAddCashExpense={onAddCashExpense}
      />

      {/* Daily Spending Calendar (Red/Green days) */}
      <DailySpendingCalendar
        transactions={state.transactions}
        selectedMonth={selectedMonth}
        dailyLimit={dailyLimit}
      />

      {/* Monthly Report & Parent/Tutor Income Tracker */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Báo cáo tổng kết {formatMonthLabel(selectedMonth)}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Thu bao nhiêu • Tiêu bao nhiêu • Còn lại bao nhiêu
              </p>
            </div>
            <div className="grid grid-cols-3 gap-4 sm:gap-6">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Thu vào</p>
                <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                  +{formatVND(monthSummary.income)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Tiêu ra</p>
                <p className="text-sm font-bold text-rose-600 dark:text-rose-400">
                  -{formatVND(monthSummary.expense)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Còn lại</p>
                <p
                  className={`text-sm font-bold ${
                    monthSummary.netSaved >= 0
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {formatVND(monthSummary.netSaved)}
                </p>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Nguồn thu từ Bố mẹ & Gia sư
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-3">
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50/70 p-2.5 dark:bg-emerald-950/30">
              <Users className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Bố mẹ gửi</p>
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {formatVND(parentIncomeMonth)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-teal-50/70 p-2.5 dark:bg-teal-950/30">
              <GraduationCap className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <div className="min-w-0">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Gia sư</p>
                <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                  {formatVND(tutorIncomeMonth)}
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Thu nhập & Chi tiêu 6 tháng</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                So sánh dòng tiền qua các tháng gần nhất
              </p>
            </div>
          </CardHeader>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={recent6MonthsData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatCompactVND}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={52}
                />
                <Tooltip
                  formatter={(value) => formatVND(Number(value ?? 0))}
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.fullLabel ?? ''
                  }
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Thu nhập" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="Chi tiêu" fill="#f43f5e" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Tỷ lệ chi tiêu</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Theo danh mục trong {formatMonthLabel(selectedMonth)}
              </p>
            </div>
          </CardHeader>
          {categoryBreakdown.length === 0 ? (
            <div className="flex h-72 items-center justify-center text-sm text-slate-400">
              Chưa có chi tiêu trong tháng này
            </div>
          ) : (
            <div className="flex h-72 flex-col justify-between">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={72}
                      paddingAngle={3}
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell
                          key={entry.name}
                          fill={CATEGORY_COLORS[entry.name] ?? '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val) => formatVND(Number(val ?? 0))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 overflow-y-auto pr-1">
                {categoryBreakdown.slice(0, 4).map((item) => {
                  const pct =
                    monthSummary.expense > 0
                      ? Math.round((item.value / monthSummary.expense) * 100)
                      : 0;
                  return (
                    <div key={item.name} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{
                            backgroundColor: CATEGORY_COLORS[item.name] ?? '#64748b',
                          }}
                        />
                        <span className="text-slate-700 dark:text-slate-300">
                          {item.name}
                        </span>
                      </div>
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {formatCompactVND(item.value)} ({pct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Row: Recent Transactions & Budget Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>5 giao dịch gần đây</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate('transactions')}
            >
              Xem tất cả
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>

          {recentTransactions.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="Chưa có giao dịch nào"
              description="Hãy thêm khoản thu nhập hoặc chi tiêu đầu tiên của bạn trong tháng này."
              actionLabel="Thêm giao dịch"
              onAction={onQuickAdd}
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryIconBadge category={tx.category} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {tx.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {tx.category} • {formatShortDate(tx.date)}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-sm font-semibold ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatVND(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Tiến độ ngân sách tháng</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Đã dùng {formatVND(totalBudgetSpent)} / {formatVND(totalBudgetLimit)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onNavigate('budgets')}
            >
              Điều chỉnh
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>

          <div className="space-y-4">
            {budgetStatuses.map((item) => {
              const barColor =
                item.level === 'exceeded' || item.level === 'warning_high'
                  ? 'bg-rose-500'
                  : item.level === 'warning_low'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';

              const badgeVariant =
                item.level === 'exceeded' || item.level === 'warning_high'
                  ? 'danger'
                  : item.level === 'warning_low'
                    ? 'warning'
                    : 'success';

              return (
                <div key={item.budget.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.budget.label}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {formatVND(item.spent)} / {formatVND(item.budget.limit)}
                      </span>
                      <Badge variant={badgeVariant}>{Math.round(item.percent)}%</Badge>
                    </div>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, item.percent)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
