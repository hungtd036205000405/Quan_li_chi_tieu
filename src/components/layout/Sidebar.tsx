import React from 'react';
import {
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  PiggyBank,
  BarChart3,
  Settings,
  Plus,
  Wallet,
  Sun,
  Moon,
  X,
} from 'lucide-react';
import type { NavTab } from '../../types/finance';
import { cn, formatVND } from '../../lib/utils';
import { Button } from '../ui/Button';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onQuickAdd: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  currentBankBalance: number;
  totalNetWorth: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'transactions', label: 'Giao dịch', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Ngân sách', icon: PieChart },
  { id: 'savings', label: 'Tiết kiệm', icon: PiggyBank },
  { id: 'analytics', label: 'Thống kê', icon: BarChart3 },
  { id: 'settings', label: 'Cài đặt', icon: Settings },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  onQuickAdd,
  theme,
  onToggleTheme,
  currentBankBalance,
  totalNetWorth,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const content = (
    <div className="flex h-full flex-col justify-between bg-white/95 px-4 py-5 backdrop-blur-md dark:bg-slate-900/95">
      <div>
        {/* Brand */}
        <div className="mb-6 flex items-center justify-between px-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Student Finance
              </h1>
              <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Quản lý tài chính cá nhân
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Quick Add Button */}
        <Button
          onClick={() => {
            onQuickAdd();
            onCloseMobile();
          }}
          className="mb-5 w-full justify-center py-2.5 text-sm font-semibold shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Thêm giao dịch nhanh
        </Button>

        {/* Navigation */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={cn(
                  'flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                )}
              >
                <Icon
                  className={cn(
                    'h-[18px] w-[18px]',
                    active ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  )}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Summary & Theme */}
      <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Số dư tài khoản
          </p>
          <p className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white">
            {formatVND(currentBankBalance)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Tổng tài sản: <span className="font-semibold text-emerald-600 dark:text-emerald-400">{formatVND(totalNetWorth)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
        >
          <span>{theme === 'dark' ? 'Giao diện tối' : 'Giao diện sáng'}</span>
          {theme === 'dark' ? (
            <Moon className="h-4 w-4 text-emerald-400" />
          ) : (
            <Sun className="h-4 w-4 text-amber-500" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 lg:block dark:border-slate-800">
        <div className="sticky top-0 h-screen">{content}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] border-r border-slate-200 shadow-2xl dark:border-slate-800">
            {content}
          </aside>
        </div>
      )}
    </>
  );
}
