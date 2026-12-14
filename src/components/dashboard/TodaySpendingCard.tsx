import React, { useState } from 'react';
import { Banknote, Smartphone, Plus, Clock } from 'lucide-react';
import { EXPENSE_CATEGORIES } from '../../data/defaultData';
import { formatShortDate, formatVND, getTodayISO } from '../../lib/utils';
import type { ExpenseCategory, Transaction } from '../../types/finance';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface TodaySpendingCardProps {
  transactions: Transaction[];
  realtimeConnected: boolean;
  dailyLimit: number;
  onAddCashExpense: (data: {
    title: string;
    amount: number;
    category: ExpenseCategory;
  }) => void;
}

const QUICK_CASH_PRESETS: Array<{
  title: string;
  amount: number;
  category: ExpenseCategory;
}> = [
  { title: 'Cơm ký túc xá', amount: 35_000, category: 'Ăn uống' },
  { title: 'Ăn sáng / Cà phê', amount: 25_000, category: 'Ăn uống' },
  { title: 'Gửi xe / Xăng xe', amount: 10_000, category: 'Xăng xe' },
];

export function TodaySpendingCard({
  transactions,
  realtimeConnected,
  dailyLimit,
  onAddCashExpense,
}: TodaySpendingCardProps) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Ăn uống');
  const [error, setError] = useState('');

  const todayISO = getTodayISO();
  const todayExpenses = transactions
    .filter((tx) => tx.type === 'expense' && tx.date === todayISO)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const viettelTotal = todayExpenses
    .filter((tx) => tx.source === 'viettel_money')
    .reduce((s, tx) => s + tx.amount, 0);

  const cashTotal = todayExpenses
    .filter((tx) => tx.source !== 'viettel_money')
    .reduce((s, tx) => s + tx.amount, 0);

  const todayTotal = viettelTotal + cashTotal;
  const dailyPercent = dailyLimit > 0 ? Math.min(100, (todayTotal / dailyLimit) * 100) : 0;
  const dailyRemaining = dailyLimit - todayTotal;
  const isOverDailyLimit = dailyLimit > 0 && todayTotal > dailyLimit;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount.replace(/[^\d]/g, ''));
    if (!title.trim()) {
      setError('Nhập tên khoản chi (ví dụ: Cơm trưa).');
      return;
    }
    if (!numeric || numeric <= 0) {
      setError('Nhập số tiền hợp lệ.');
      return;
    }
    onAddCashExpense({
      title: title.trim(),
      amount: numeric,
      category,
    });
    setTitle('');
    setAmount('');
    setError('');
  };

  return (
    <Card className="border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/40 dark:border-emerald-900/50 dark:from-slate-900 dark:to-emerald-950/20">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* Left: Today's breakdown */}
        <div className="flex-1 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Chi tiêu hôm nay ({formatShortDate(todayISO)})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tự động cập nhật từ Viettel Money & nhập nhanh tiền mặt
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hạn mức ngày: <strong>{formatVND(dailyLimit)}</strong>
              </p>
              <p className="text-2xl font-bold text-rose-600 dark:text-rose-400">
                -{formatVND(todayTotal)}
              </p>
            </div>
          </div>

          {/* Daily Limit Progress */}
          <div className="space-y-1.5 rounded-xl bg-white/80 p-3 dark:bg-slate-900/60">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                Tiến độ hạn mức {formatVND(dailyLimit)}/ngày
              </span>
              <span
                className={`font-semibold ${
                  isOverDailyLimit
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isOverDailyLimit
                  ? `Vượt ${formatVND(Math.abs(dailyRemaining))}`
                  : `Còn lại ${formatVND(dailyRemaining)}`}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isOverDailyLimit ? 'bg-rose-500' : dailyPercent >= 70 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${dailyPercent}%` }}
              />
            </div>
          </div>

          {/* 2 channels: Viettel Money Realtime vs Cash */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <Smartphone className="h-4 w-4 text-emerald-600" />
                  <span>Viettel Money (Tự động)</span>
                </div>
                <Badge variant={realtimeConnected ? 'success' : 'default'}>
                  {realtimeConnected ? 'Realtime' : 'Offline'}
                </Badge>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {formatVND(viettelTotal)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white/90 p-3 dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <Banknote className="h-4 w-4 text-amber-600" />
                  <span>Tiền mặt / Nhập tay</span>
                </div>
                <Badge variant="info">Hôm nay</Badge>
              </div>
              <p className="mt-1.5 text-lg font-bold text-slate-900 dark:text-white">
                {formatVND(cashTotal)}
              </p>
            </div>
          </div>

          {/* Today's list */}
          {todayExpenses.length > 0 && (
            <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
              {todayExpenses.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-1.5 text-xs dark:bg-slate-800/50"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        tx.source === 'viettel_money' ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                      {tx.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      ({tx.category})
                    </span>
                  </div>
                  <span className="ml-2 shrink-0 font-semibold text-rose-600 dark:text-rose-400">
                    -{formatVND(tx.amount)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Quick Cash Input Form */}
        <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs lg:w-88 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Nhập nhanh chi tiêu tiền mặt
          </p>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Điền nhanh khi bạn trả tiền mặt trong ngày
          </p>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_CASH_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => {
                  setTitle(preset.title);
                  setAmount(String(preset.amount));
                  setCategory(preset.category);
                  setError('');
                }}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 cursor-pointer"
              >
                + {preset.title} ({preset.amount / 1000}k)
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-3 space-y-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Bạn vừa tiêu gì? (vd: Cơm trưa)"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1000}
                step={1000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Số tiền (đ)"
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {error && <p className="text-xs text-rose-600">{error}</p>}

            <Button type="submit" className="w-full">
              <Plus className="h-4 w-4" />
              Ghi chi tiêu tiền mặt
            </Button>
          </form>
        </div>
      </div>
    </Card>
  );
}
