import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowLeftRight,
  Download,
  Filter,
  FileSpreadsheet,
} from 'lucide-react';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../data/defaultData';
import { CategoryIconBadge } from '../lib/categoryIcons';
import { exportTransactionsToCSV } from '../lib/financeCalculations';
import {
  formatMonthLabel,
  formatShortDate,
  formatVND,
  getMonthKey,
  getTodayISO,
} from '../lib/utils';
import type { Transaction, TransactionType } from '../types/finance';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface TransactionsPageProps {
  transactions: Transaction[];
  availableMonths: string[];
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  onOpenAdd: (type?: TransactionType) => void;
  onOpenEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onOpenViettelImport: () => void;
}

export function TransactionsPage({
  transactions,
  availableMonths,
  selectedMonth,
  onSelectMonth,
  onOpenAdd,
  onOpenEdit,
  onDelete,
  onOpenViettelImport,
}: TransactionsPageProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [monthFilter, setMonthFilter] = useState<string>(selectedMonth);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const allCategories = [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (monthFilter !== 'all' && getMonthKey(tx.date) !== monthFilter) {
          return false;
        }
        if (dateFilter && tx.date !== dateFilter) {
          return false;
        }
        if (typeFilter !== 'all' && tx.type !== typeFilter) {
          return false;
        }
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) {
          return false;
        }
        if (search.trim()) {
          const q = search.trim().toLowerCase();
          const inTitle = tx.title.toLowerCase().includes(q);
          const inNote = (tx.note ?? '').toLowerCase().includes(q);
          const inCat = tx.category.toLowerCase().includes(q);
          if (!inTitle && !inNote && !inCat) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [transactions, monthFilter, dateFilter, typeFilter, categoryFilter, search]);

  const totalIncomeFiltered = filtered
    .filter((t) => t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
  const totalExpenseFiltered = filtered
    .filter((t) => t.type === 'expense')
    .reduce((s, t) => s + t.amount, 0);

  const todayISO = getTodayISO();
  const spentToday = transactions
    .filter((t) => t.type === 'expense' && t.date === todayISO)
    .reduce((s, t) => s + t.amount, 0);

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(filtered);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-finance-${monthFilter === 'all' ? 'tat-ca' : monthFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Quản lý giao dịch
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Hôm nay ({formatShortDate(todayISO)}) bạn đã chi:{' '}
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              {formatVND(spentToday)}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={onOpenViettelImport}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Đồng bộ Viettel Money
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" />
            Xuất CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onOpenAdd('income')}>
            <Plus className="h-4 w-4" />
            Thêm thu nhập
          </Button>
          <Button size="sm" onClick={() => onOpenAdd('expense')}>
            <Plus className="h-4 w-4" />
            Thêm chi tiêu
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên giao dịch, ghi chú..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <select
            value={monthFilter}
            onChange={(e) => {
              setMonthFilter(e.target.value);
              if (e.target.value !== 'all') onSelectMonth(e.target.value);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">Tất cả các tháng</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | TransactionType)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">Tất cả loại</option>
            <option value="income">Thu nhập</option>
            <option value="expense">Chi tiêu</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
          >
            <option value="all">Tất cả danh mục</option>
            {allCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500 dark:text-slate-400">Lọc theo ngày:</span>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter('')}
                className="text-emerald-600 hover:underline dark:text-emerald-400 cursor-pointer"
              >
                Xóa ngày
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span className="text-slate-500 dark:text-slate-400">
              Hiển thị <strong className="text-slate-800 dark:text-slate-200">{filtered.length}</strong> giao dịch
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              Thu: <strong>+{formatVND(totalIncomeFiltered)}</strong>
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              Chi: <strong>-{formatVND(totalExpenseFiltered)}</strong>
            </span>
          </div>
        </div>
      </Card>

      {/* Transactions List */}
      <Card className="overflow-hidden p-0">
        {filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={ArrowLeftRight}
              title="Không tìm thấy giao dịch nào"
              description="Thử thay đổi bộ lọc hoặc thêm giao dịch mới để bắt đầu theo dõi."
              actionLabel="Thêm giao dịch"
              onAction={() => onOpenAdd('expense')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3.5">Giao dịch</th>
                  <th className="px-4 py-3.5">Danh mục</th>
                  <th className="px-4 py-3.5">Ngày</th>
                  <th className="px-4 py-3.5 text-right">Số tiền</th>
                  <th className="px-5 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((tx) => (
                  <tr
                    key={tx.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <CategoryIconBadge category={tx.category} />
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {tx.title}
                          </div>
                          {tx.note && (
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {tx.note}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={tx.type === 'income' ? 'success' : 'default'}>
                        {tx.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {formatShortDate(tx.date)}
                    </td>
                    <td
                      className={`px-4 py-3.5 text-right font-semibold whitespace-nowrap ${
                        tx.type === 'income'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {formatVND(tx.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenEdit(tx)}
                          title="Chỉnh sửa"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingTx(tx)}
                          title="Xóa"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={() => {
          if (deletingTx) onDelete(deletingTx.id);
        }}
        title="Xóa giao dịch"
        description={`Bạn có chắc muốn xóa giao dịch "${deletingTx?.title}" (${
          deletingTx ? formatVND(deletingTx.amount) : ''
        })? Hành động này sẽ cập nhật lại số dư ngay lập tức.`}
        confirmText="Xóa giao dịch"
      />
    </div>
  );
}
