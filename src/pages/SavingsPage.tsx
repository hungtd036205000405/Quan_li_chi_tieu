import React, { useState } from 'react';
import {
  PiggyBank,
  Plus,
  ArrowDownToLine,
  ArrowUpFromLine,
  Trash2,
  Target,
  History,
} from 'lucide-react';
import { getGoalBalance } from '../lib/financeCalculations';
import { formatShortDate, formatVND, getTodayISO } from '../lib/utils';
import type { SavingsGoal, SavingsTransaction } from '../types/finance';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { EmptyState } from '../components/ui/EmptyState';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface SavingsPageProps {
  goals: SavingsGoal[];
  savingsTransactions: SavingsTransaction[];
  totalSavings: number;
  currentBankBalance: number;
  onCreateGoal: (goal: Omit<SavingsGoal, 'id' | 'createdAt'>) => void;
  onDeleteGoal: (goalId: string) => void;
  onSavingsTransfer: (tx: Omit<SavingsTransaction, 'id' | 'createdAt'>) => void;
}

export function SavingsPage({
  goals,
  savingsTransactions,
  totalSavings,
  currentBankBalance,
  onCreateGoal,
  onDeleteGoal,
  onSavingsTransfer,
}: SavingsPageProps) {
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalNote, setGoalNote] = useState('');
  const [goalError, setGoalError] = useState('');

  const [transferModal, setTransferModal] = useState<{
    goal: SavingsGoal;
    type: 'deposit' | 'withdraw';
  } | null>(null);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferDate, setTransferDate] = useState(getTodayISO());
  const [transferNote, setTransferNote] = useState('');
  const [affectsBank, setAffectsBank] = useState(true);
  const [transferError, setTransferError] = useState('');

  const [deletingGoal, setDeletingGoal] = useState<SavingsGoal | null>(null);

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(goalTarget);
    if (!goalName.trim()) {
      setGoalError('Vui lòng nhập tên mục tiêu.');
      return;
    }
    if (!target || target <= 0) {
      setGoalError('Vui lòng nhập số tiền mục tiêu hợp lệ.');
      return;
    }
    onCreateGoal({
      name: goalName.trim(),
      targetAmount: target,
      note: goalNote.trim() || undefined,
    });
    setGoalName('');
    setGoalTarget('');
    setGoalNote('');
    setGoalError('');
    setGoalModalOpen(false);
  };

  const openTransfer = (goal: SavingsGoal, type: 'deposit' | 'withdraw') => {
    setTransferModal({ goal, type });
    setTransferAmount('');
    setTransferDate(getTodayISO());
    setTransferNote('');
    setAffectsBank(true);
    setTransferError('');
  };

  const handleTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferModal) return;
    const amount = Number(transferAmount);
    if (!amount || amount <= 0) {
      setTransferError('Vui lòng nhập số tiền hợp lệ lớn hơn 0.');
      return;
    }

    const currentGoalBal = getGoalBalance(transferModal.goal.id, savingsTransactions);
    if (transferModal.type === 'withdraw' && amount > currentGoalBal) {
      setTransferError(
        `Số tiền rút vượt quá số dư hiện có trong quỹ (${formatVND(currentGoalBal)}).`
      );
      return;
    }

    onSavingsTransfer({
      goalId: transferModal.goal.id,
      type: transferModal.type,
      amount,
      date: transferDate,
      note:
        transferNote.trim() ||
        (transferModal.type === 'deposit'
          ? `Gửi vào ${transferModal.goal.name}`
          : `Rút từ ${transferModal.goal.name}`),
      affectsBankBalance: affectsBank,
    });
    setTransferModal(null);
  };

  const sortedHistory = [...savingsTransactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Quản lý tiết kiệm & Tích lũy
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tiền chuyển vào quỹ tiết kiệm không tính là chi tiêu tiêu dùng (không tính trùng)
          </p>
        </div>
        <Button size="sm" onClick={() => setGoalModalOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo mục tiêu mới
        </Button>
      </div>

      {/* Top Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card className="border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                Tổng quỹ tiết kiệm & tài sản tích lũy
              </p>
              <p className="mt-1.5 text-3xl font-bold text-emerald-700 dark:text-emerald-400">
                {formatVND(totalSavings)}
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-300">
              <PiggyBank className="h-6 w-6" />
            </div>
          </div>
        </Card>

        <Card>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Số dư tài khoản ngân hàng khả dụng
              </p>
              <p className="mt-1.5 text-3xl font-bold text-slate-900 dark:text-white">
                {formatVND(currentBankBalance)}
              </p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Target className="h-6 w-6" />
            </div>
          </div>
        </Card>
      </div>

      {/* Goals Grid */}
      {goals.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="Chưa có mục tiêu tiết kiệm"
          description="Tạo mục tiêu như Mua laptop, Quỹ dự phòng hoặc Tiết kiệm 20 triệu để theo dõi tiến độ."
          actionLabel="Tạo mục tiêu"
          onAction={() => setGoalModalOpen(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {goals.map((goal) => {
            const current = getGoalBalance(goal.id, savingsTransactions);
            const pct = goal.targetAmount > 0 ? Math.min(100, (current / goal.targetAmount) * 100) : 0;

            return (
              <Card key={goal.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        {goal.name}
                      </h3>
                      {goal.note && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {goal.note}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeletingGoal(goal)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 cursor-pointer"
                      title="Xóa mục tiêu"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                        {formatVND(current)}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        / {formatVND(goal.targetAmount)}
                      </span>
                    </div>

                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>Tiến độ: {Math.round(pct)}%</span>
                      <span>
                        Còn thiếu:{' '}
                        {formatVND(Math.max(0, goal.targetAmount - current))}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openTransfer(goal, 'deposit')}
                  >
                    <ArrowDownToLine className="h-3.5 w-3.5" />
                    Nạp tiền
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => openTransfer(goal, 'withdraw')}
                    disabled={current <= 0}
                  >
                    <ArrowUpFromLine className="h-3.5 w-3.5" />
                    Rút tiền
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Savings History */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <CardTitle>Lịch sử thay đổi quỹ tiết kiệm</CardTitle>
          </div>
        </CardHeader>

        {sortedHistory.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Chưa có lịch sử nạp/rút quỹ tiết kiệm.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {sortedHistory.map((item) => {
              const goal = goals.find((g) => g.id === item.goalId);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        {goal?.name ?? 'Mục tiêu đã xóa'}
                      </span>
                      <Badge variant={item.type === 'deposit' ? 'success' : 'warning'}>
                        {item.type === 'deposit' ? 'Nạp vào' : 'Rút ra'}
                      </Badge>
                      {!item.affectsBankBalance && (
                        <Badge variant="info">Tài sản ban đầu</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatShortDate(item.date)}
                      {item.note ? ` • ${item.note}` : ''}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-semibold ${
                      item.type === 'deposit'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {item.type === 'deposit' ? '+' : '-'}
                    {formatVND(item.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Create Goal Modal */}
      <Modal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        title="Tạo mục tiêu tiết kiệm"
      >
        <form onSubmit={handleCreateGoal} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tên mục tiêu *
            </label>
            <input
              type="text"
              value={goalName}
              onChange={(e) => setGoalName(e.target.value)}
              placeholder="Ví dụ: Tiết kiệm 20 triệu đồng"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Số tiền mục tiêu (VNĐ) *
            </label>
            <input
              type="number"
              min={10000}
              step={100000}
              value={goalTarget}
              onChange={(e) => setGoalTarget(e.target.value)}
              placeholder="20000000"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Ghi chú
            </label>
            <input
              type="text"
              value={goalNote}
              onChange={(e) => setGoalNote(e.target.value)}
              placeholder="Mô tả ngắn..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          {goalError && <p className="text-xs text-rose-600">{goalError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setGoalModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Tạo mục tiêu</Button>
          </div>
        </form>
      </Modal>

      {/* Deposit / Withdraw Modal */}
      <Modal
        open={Boolean(transferModal)}
        onClose={() => setTransferModal(null)}
        title={
          transferModal?.type === 'deposit'
            ? `Nạp tiền vào "${transferModal.goal.name}"`
            : `Rút tiền từ "${transferModal?.goal.name}"`
        }
        subtitle="Chuyển tiền giữa số dư tài khoản và quỹ tiết kiệm"
      >
        <form onSubmit={handleTransferSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Số tiền (VNĐ) *
            </label>
            <input
              type="number"
              min={1000}
              step={10000}
              value={transferAmount}
              onChange={(e) => setTransferAmount(e.target.value)}
              placeholder="500000"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              autoFocus
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Ngày thực hiện *
            </label>
            <input
              type="date"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Ghi chú
            </label>
            <input
              type="text"
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="Ví dụ: Trích tiền gia sư tháng này"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={affectsBank}
              onChange={(e) => setAffectsBank(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            <span>
              {transferModal?.type === 'deposit'
                ? 'Trừ từ số dư tài khoản ngân hàng hiện tại'
                : 'Cộng lại vào số dư tài khoản ngân hàng'}
            </span>
          </label>

          {transferError && <p className="text-xs text-rose-600">{transferError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTransferModal(null)}>
              Hủy
            </Button>
            <Button type="submit">
              {transferModal?.type === 'deposit' ? 'Xác nhận nạp' : 'Xác nhận rút'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        onConfirm={() => {
          if (deletingGoal) onDeleteGoal(deletingGoal.id);
        }}
        title="Xóa mục tiêu tiết kiệm"
        description={`Bạn có chắc muốn xóa mục tiêu "${deletingGoal?.name}"? Lịch sử nạp/rút của mục tiêu này cũng sẽ bị xóa.`}
        confirmText="Xóa mục tiêu"
      />
    </div>
  );
}
