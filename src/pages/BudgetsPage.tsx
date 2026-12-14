import React, { useState } from 'react';
import { Plus, Pencil, Trash2, AlertTriangle, CheckCircle2, PieChart } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../data/defaultData';
import type { BudgetStatus } from '../lib/financeCalculations';
import { formatMonthLabel, formatVND } from '../lib/utils';
import type { Budget, ExpenseCategory } from '../types/finance';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface BudgetsPageProps {
  selectedMonth: string;
  budgetStatuses: BudgetStatus[];
  onSaveBudget: (budget: Omit<Budget, 'id'>, editingId?: string) => void;
  onDeleteBudget: (id: string) => void;
}

export function BudgetsPage({
  selectedMonth,
  budgetStatuses,
  onSaveBudget,
  onDeleteBudget,
}: BudgetsPageProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [label, setLabel] = useState('');
  const [limit, setLimit] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<ExpenseCategory[]>(['Học tập']);
  const [error, setError] = useState('');
  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);

  const totalLimit = budgetStatuses.reduce((s, b) => s + b.budget.limit, 0);
  const totalSpent = budgetStatuses.reduce((s, b) => s + b.spent, 0);
  const totalRemaining = totalLimit - totalSpent;

  const openCreate = () => {
    setEditingBudget(null);
    setLabel('');
    setLimit('300000');
    setSelectedCategories(['Học tập']);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (budget: Budget) => {
    setEditingBudget(budget);
    setLabel(budget.label);
    setLimit(String(budget.limit));
    setSelectedCategories(budget.categories);
    setError('');
    setModalOpen(true);
  };

  const toggleCategory = (cat: ExpenseCategory) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericLimit = Number(limit);
    if (!label.trim()) {
      setError('Vui lòng nhập tên ngân sách.');
      return;
    }
    if (!numericLimit || numericLimit <= 0) {
      setError('Vui lòng nhập hạn mức hợp lệ.');
      return;
    }
    if (selectedCategories.length === 0) {
      setError('Chọn ít nhất 1 danh mục chi tiêu.');
      return;
    }
    onSaveBudget(
      {
        label: label.trim(),
        limit: numericLimit,
        categories: selectedCategories,
      },
      editingBudget?.id
    );
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Quản lý ngân sách
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Theo dõi hạn mức chi tiêu trong {formatMonthLabel(selectedMonth)}
          </p>
        </div>

        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Thêm ngân sách
        </Button>
      </div>

      {/* Overview cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Tổng ngân sách tháng
          </p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white">
            {formatVND(totalLimit)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Đã chi theo ngân sách
          </p>
          <p className="mt-1.5 text-2xl font-bold text-rose-600 dark:text-rose-400">
            {formatVND(totalSpent)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Còn lại trong ngân sách
          </p>
          <p
            className={`mt-1.5 text-2xl font-bold ${
              totalRemaining >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatVND(totalRemaining)}
          </p>
        </Card>
      </div>

      {/* Budget list */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {budgetStatuses.map(({ budget, spent, remaining, percent, level, labelText }) => {
          const barColor =
            level === 'exceeded' || level === 'warning_high'
              ? 'bg-rose-500'
              : level === 'warning_low'
                ? 'bg-amber-500'
                : 'bg-emerald-500';

          const badgeVariant =
            level === 'exceeded' || level === 'warning_high'
              ? 'danger'
              : level === 'warning_low'
                ? 'warning'
                : 'success';

          return (
            <Card key={budget.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <PieChart className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {budget.label}
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Danh mục: {budget.categories.join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(budget)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                      title="Chỉnh sửa ngân sách"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(budget)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 cursor-pointer"
                      title="Xóa ngân sách"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">
                      Đã chi: <strong>{formatVND(spent)}</strong>
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {Math.round(percent)}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                <div className="space-y-0.5">
                  <p className="text-slate-500 dark:text-slate-400">
                    Hạn mức: <strong className="text-slate-700 dark:text-slate-200">{formatVND(budget.limit)}</strong>
                  </p>
                  <p
                    className={
                      remaining >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }
                  >
                    {remaining >= 0
                      ? `Còn lại: ${formatVND(remaining)}`
                      : `Vượt: ${formatVND(Math.abs(remaining))}`}
                  </p>
                </div>

                <Badge variant={badgeVariant}>
                  {level === 'normal' ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <AlertTriangle className="h-3 w-3" />
                  )}
                  {labelText}
                </Badge>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Add/Edit Budget Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBudget ? 'Chỉnh sửa ngân sách' : 'Thêm ngân sách mới'}
        subtitle="Thiết lập hạn mức chi tiêu theo từng nhóm danh mục"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tên ngân sách *
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ví dụ: Học tập & Sách vở"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Hạn mức hàng tháng (VNĐ) *
            </label>
            <input
              type="number"
              min={1000}
              step={10000}
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Áp dụng cho danh mục chi tiêu *
            </label>
            <div className="flex flex-wrap gap-2">
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Lưu ngân sách</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingBudget)}
        onClose={() => setDeletingBudget(null)}
        onConfirm={() => {
          if (deletingBudget) onDeleteBudget(deletingBudget.id);
        }}
        title="Xóa ngân sách"
        description={`Bạn có chắc muốn xóa ngân sách "${deletingBudget?.label}"? Các giao dịch đã ghi nhận vẫn được giữ nguyên.`}
        confirmText="Xóa"
      />
    </div>
  );
}
