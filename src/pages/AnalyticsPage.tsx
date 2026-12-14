import { Download, TrendingUp, TrendingDown, Award, PiggyBank, Smartphone, Banknote, Clock } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  calculateMonthSummary,
  exportTransactionsToCSV,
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
import type { FinanceState } from '../types/finance';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

interface AnalyticsPageProps {
  state: FinanceState;
  selectedMonth: string;
}

export function AnalyticsPage({ state, selectedMonth }: AnalyticsPageProps) {
  const recent6 = getRecentMonths(selectedMonth, 6);
  const monthlyRows = recent6.map((mKey) => {
    const summary = calculateMonthSummary(state, mKey);
    const [, m] = mKey.split('-');
    return {
      monthKey: mKey,
      shortLabel: `T${Number(m)}`,
      label: formatMonthLabel(mKey),
      income: summary.income,
      expense: summary.expense,
      saved: summary.netSaved,
    };
  });

  const currentSummary = calculateMonthSummary(state, selectedMonth);
  const prevMonthKey = recent6[recent6.length - 2];
  const prevSummary = prevMonthKey
    ? calculateMonthSummary(state, prevMonthKey)
    : null;

  const expenseDiffPercent =
    prevSummary && prevSummary.expense > 0
      ? Math.round(((currentSummary.expense - prevSummary.expense) / prevSummary.expense) * 100)
      : null;

  const topCategories = getExpenseByCategory(state.transactions, selectedMonth);
  const topCategory = topCategories[0];

  // Today & Monthly breakdown: Viettel Money vs Manual/Cash
  const todayISO = getTodayISO();
  const todayExpenses = state.transactions.filter(
    (tx) => tx.type === 'expense' && tx.date === todayISO
  );
  const todayViettelExpense = todayExpenses
    .filter((tx) => tx.source === 'viettel_money')
    .reduce((s, tx) => s + tx.amount, 0);
  const todayManualExpense = todayExpenses
    .filter((tx) => tx.source !== 'viettel_money')
    .reduce((s, tx) => s + tx.amount, 0);
  const todayTotalExpense = todayViettelExpense + todayManualExpense;

  const monthExpenses = state.transactions.filter(
    (tx) => tx.type === 'expense' && getMonthKey(tx.date) === selectedMonth
  );
  const monthViettelExpense = monthExpenses
    .filter((tx) => tx.source === 'viettel_money')
    .reduce((s, tx) => s + tx.amount, 0);
  const monthManualExpense = monthExpenses
    .filter((tx) => tx.source !== 'viettel_money')
    .reduce((s, tx) => s + tx.amount, 0);

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(state.transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-finance-bao-cao-${selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Thống kê & Báo cáo
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Phân tích xu hướng thu chi trong 6 tháng gần nhất
          </p>
        </div>

        <Button size="sm" variant="outline" onClick={handleExportCSV}>
          <Download className="h-4 w-4" />
          Xuất toàn bộ CSV
        </Button>
      </div>

      {/* Insight cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Thu nhập {formatMonthLabel(selectedMonth)}
            </p>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            {formatVND(currentSummary.income)}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Chi tiêu {formatMonthLabel(selectedMonth)}
            </p>
            <TrendingDown className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatVND(currentSummary.expense)}
          </p>
          {expenseDiffPercent !== null && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {expenseDiffPercent >= 0 ? `Tăng ${expenseDiffPercent}%` : `Giảm ${Math.abs(expenseDiffPercent)}%`} so với tháng trước
            </p>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tiết kiệm ròng tháng này
            </p>
            <PiggyBank className="h-4 w-4 text-teal-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-teal-600 dark:text-teal-400">
            {formatVND(currentSummary.netSaved)}
          </p>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Danh mục tiêu nhiều nhất
            </p>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 truncate text-lg font-bold text-slate-900 dark:text-white">
            {topCategory ? topCategory.name : 'Chưa có dữ liệu'}
          </p>
          {topCategory && (
            <p className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
              {formatVND(topCategory.value)}
            </p>
          )}
        </Card>
      </div>

      {/* Today & Source Breakdown (Viettel Money vs Manual/Cash) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <div>
                <CardTitle>Chi tiêu hôm nay ({formatShortDate(todayISO)})</CardTitle>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Phân tách theo Viettel Money và Nhập tay (tiền mặt)
                </p>
              </div>
            </div>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400">
              -{formatVND(todayTotalExpense)}
            </span>
          </CardHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Smartphone className="h-4 w-4 text-emerald-600" />
                <span>Đồng bộ Viettel Money</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {formatVND(todayViettelExpense)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {todayTotalExpense > 0
                  ? `${Math.round((todayViettelExpense / todayTotalExpense) * 100)}% tổng chi hôm nay`
                  : 'Chưa có giao dịch hôm nay'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Banknote className="h-4 w-4 text-amber-600" />
                <span>Tự nhập tay (Tiền mặt)</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {formatVND(todayManualExpense)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {todayTotalExpense > 0
                  ? `${Math.round((todayManualExpense / todayTotalExpense) * 100)}% tổng chi hôm nay`
                  : 'Chưa có giao dịch hôm nay'}
              </p>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Nguồn chi tiêu {formatMonthLabel(selectedMonth)}</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                So sánh chi tiêu qua Viettel Money và Tiền mặt nhập tay trong tháng
              </p>
            </div>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400">
              -{formatVND(currentSummary.expense)}
            </span>
          </CardHeader>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Smartphone className="h-4 w-4 text-emerald-600" />
                <span>Đồng bộ Viettel Money</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {formatVND(monthViettelExpense)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {currentSummary.expense > 0
                  ? `${Math.round((monthViettelExpense / currentSummary.expense) * 100)}% chi tiêu tháng`
                  : '0%'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                <Banknote className="h-4 w-4 text-amber-600" />
                <span>Tự nhập tay (Tiền mặt)</span>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {formatVND(monthManualExpense)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                {currentSummary.expense > 0
                  ? `${Math.round((monthManualExpense / currentSummary.expense) * 100)}% chi tiêu tháng`
                  : '0%'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Xu hướng chi tiêu 6 tháng gần nhất</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Theo dõi biến động chi tiêu qua từng tháng
              </p>
            </div>
          </CardHeader>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyRows} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactVND} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  formatter={(val) => formatVND(Number(val ?? 0))}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
                />
                <Area
                  type="monotone"
                  dataKey="expense"
                  name="Chi tiêu"
                  stroke="#f43f5e"
                  strokeWidth={2.5}
                  fill="url(#expenseGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>So sánh Thu nhập, Chi tiêu & Tiết kiệm</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tổng hợp theo từng tháng
              </p>
            </div>
          </CardHeader>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyRows} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={formatCompactVND} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} width={52} />
                <Tooltip
                  formatter={(val) => formatVND(Number(val ?? 0))}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.label ?? ''}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="income" name="Thu nhập" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="Chi tiêu" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="saved" name="Tiết kiệm" fill="#0d9488" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Monthly summary table */}
      <Card className="overflow-hidden p-0">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <CardTitle>Bảng tổng hợp 6 tháng gần nhất</CardTitle>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3">Tháng</th>
                <th className="px-4 py-3 text-right">Tổng thu nhập</th>
                <th className="px-4 py-3 text-right">Tổng chi tiêu</th>
                <th className="px-5 py-3 text-right">Tiết kiệm ròng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {[...monthlyRows].reverse().map((row) => (
                <tr key={row.monthKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    {row.label}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-emerald-600 dark:text-emerald-400">
                    +{formatVND(row.income)}
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-rose-600 dark:text-rose-400">
                    -{formatVND(row.expense)}
                  </td>
                  <td
                    className={`px-5 py-3 text-right font-semibold ${
                      row.saved >= 0
                        ? 'text-teal-600 dark:text-teal-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {formatVND(row.saved)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
