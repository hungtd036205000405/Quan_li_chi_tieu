import { useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Flame } from 'lucide-react';
import {
  formatCompactVND,
  formatMonthLabel,
  formatShortDate,
  formatVND,
  getMonthKey,
  getTodayISO,
} from '../../lib/utils';
import type { Transaction } from '../../types/finance';
import { Badge } from '../ui/Badge';
import { Card, CardHeader, CardTitle } from '../ui/Card';
import { CategoryIconBadge } from '../../lib/categoryIcons';

interface DailySpendingCalendarProps {
  transactions: Transaction[];
  selectedMonth: string; // YYYY-MM
  dailyLimit: number;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function DailySpendingCalendar({
  transactions,
  selectedMonth,
  dailyLimit,
}: DailySpendingCalendarProps) {
  const todayISO = getTodayISO();
  const [selectedDayISO, setSelectedDayISO] = useState<string>(() =>
    getMonthKey(todayISO) === selectedMonth ? todayISO : `${selectedMonth}-01`
  );

  const [yearStr, monthStr] = selectedMonth.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1; // 0-based

  const { cells, dailyTotals, greenCount, redCount } = useMemo(() => {
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    // Monday-first offset: JS getDay() returns 0=Sun..6=Sat -> convert to 0=Mon..6=Sun
    const firstDayJs = new Date(year, monthIndex, 1).getDay();
    const leadingEmpty = (firstDayJs + 6) % 7;

    const totals = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense' || getMonthKey(tx.date) !== selectedMonth) continue;
      totals.set(tx.date, (totals.get(tx.date) ?? 0) + tx.amount);
    }

    let green = 0;
    let red = 0;
    const gridCells: Array<{ day: number; iso: string; spent: number } | null> = [];

    for (let i = 0; i < leadingEmpty; i++) {
      gridCells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${yearStr}-${monthStr}-${String(day).padStart(2, '0')}`;
      const spent = totals.get(iso) ?? 0;
      if (spent > 0) {
        if (dailyLimit > 0 && spent > dailyLimit) {
          red++;
        } else {
          green++;
        }
      }
      gridCells.push({ day, iso, spent });
    }

    return { cells: gridCells, dailyTotals: totals, greenCount: green, redCount: red };
  }, [transactions, selectedMonth, dailyLimit, year, monthIndex, yearStr, monthStr]);

  const activeDayISO =
    getMonthKey(selectedDayISO) === selectedMonth ? selectedDayISO : `${selectedMonth}-01`;
  const activeDaySpent = dailyTotals.get(activeDayISO) ?? 0;
  const activeDayTxs = transactions
    .filter((tx) => tx.type === 'expense' && tx.date === activeDayISO)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <Card>
      <CardHeader className="flex-wrap gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <CardTitle>Lịch chi tiêu {formatMonthLabel(selectedMonth)}</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Xanh: trong hạn mức ({formatVND(dailyLimit)}/ngày) • Đỏ: vượt hạn mức
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="success">
            <CheckCircle2 className="h-3 w-3" />
            {greenCount} ngày đạt chuẩn
          </Badge>
          <Badge variant="danger">
            <Flame className="h-3 w-3" />
            {redCount} ngày vượt mức
          </Badge>
        </div>
      </CardHeader>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-slate-400 dark:text-slate-500">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="py-1">
            {wd}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="mt-1 grid grid-cols-7 gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty_${idx}`} className="h-14 rounded-xl sm:h-16" />;
          }

          const isToday = cell.iso === todayISO;
          const isSelected = cell.iso === activeDayISO;
          const hasSpent = cell.spent > 0;
          const isOver = hasSpent && dailyLimit > 0 && cell.spent > dailyLimit;
          const isUnderOrEqual = hasSpent && !isOver;

          let colorClasses =
            'border-slate-200/70 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300';
          if (isOver) {
            colorClasses =
              'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100/80 dark:border-rose-800/80 dark:bg-rose-950/50 dark:text-rose-200';
          } else if (isUnderOrEqual) {
            colorClasses =
              'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/80 dark:border-emerald-800/80 dark:bg-emerald-950/50 dark:text-emerald-200';
          }

          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => setSelectedDayISO(cell.iso)}
              className={`relative flex h-14 flex-col items-center justify-between rounded-xl border p-1.5 transition-all sm:h-16 cursor-pointer ${colorClasses} ${
                isSelected ? 'ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900' : ''
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`text-xs font-semibold ${
                    isToday
                      ? 'rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] text-white dark:bg-white dark:text-slate-900'
                      : ''
                  }`}
                >
                  {cell.day}
                </span>
                {hasSpent && (
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isOver ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                )}
              </div>

              <span className="w-full truncate text-center text-[10px] font-bold sm:text-[11px]">
                {hasSpent ? `-${formatCompactVND(cell.spent)}` : '—'}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Day Details */}
      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Chi tiết ngày {formatShortDate(activeDayISO)}
            </span>
            {activeDaySpent > 0 && (
              <Badge variant={activeDaySpent > dailyLimit ? 'danger' : 'success'}>
                {activeDaySpent > dailyLimit
                  ? `Vượt ${formatVND(activeDaySpent - dailyLimit)}`
                  : 'Trong hạn mức'}
              </Badge>
            )}
          </div>
          <span
            className={`text-sm font-bold ${
              activeDaySpent > dailyLimit
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {activeDaySpent > 0 ? `-${formatVND(activeDaySpent)}` : '0đ'}
          </span>
        </div>

        {activeDayTxs.length === 0 ? (
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Không có khoản chi tiêu nào trong ngày này.
          </p>
        ) : (
          <div className="mt-2.5 space-y-2">
            {activeDayTxs.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-2 text-xs shadow-2xs dark:bg-slate-900"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <CategoryIconBadge category={tx.category} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                      {tx.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {tx.category} • {tx.source === 'viettel_money' ? 'Viettel Money' : 'Tiền mặt'}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-semibold text-rose-600 dark:text-rose-400">
                  -{formatVND(tx.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}
