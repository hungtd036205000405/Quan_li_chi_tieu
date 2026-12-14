import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Menu,
  Plus,
  Wallet,
  LayoutDashboard,
  ArrowLeftRight,
  PieChart,
  PiggyBank,
} from 'lucide-react';
import { Sidebar } from './components/layout/Sidebar';
import { TransactionModal } from './components/transactions/TransactionModal';
import { ViettelMoneyImportModal } from './components/transactions/ViettelMoneyImportModal';
import {
  parseSingleViettelNotification,
  type ParsedViettelTransaction,
} from './lib/viettelMoneyParser';
import { Button } from './components/ui/Button';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import {
  calculateBudgetStatuses,
  calculateOverallBalances,
  getAvailableMonths,
  getDueRecurringIncomes,
} from './lib/financeCalculations';
import { generateId, getMonthKey, getTodayISO } from './lib/utils';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { DashboardPage } from './pages/DashboardPage';
import { SavingsPage } from './pages/SavingsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';
import {
  deleteTransactionFromDB,
  loadFinanceState,
  resetFinanceStorage,
  saveFinanceState,
  upsertTransactionToDB,
} from './services/storageService';
import { getSupabaseClient, isSupabaseConfigured } from './services/supabaseClient';
import type {
  Budget,
  ExpenseCategory,
  FinanceState,
  NavTab,
  RecurringIncome,
  SavingsGoal,
  SavingsTransaction,
  Transaction,
  TransactionType,
  UserSettings,
} from './types/finance';

export function App() {
  const [state, setState] = useState<FinanceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getMonthKey(new Date()));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Transaction modal state
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState<TransactionType>('expense');
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [viettelModalOpen, setViettelModalOpen] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [realtimeConnected, setRealtimeConnected] = useState(false);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  // Initial load + URL Quick-Sync (?vm_text=...) for iPhone Shortcuts
  useEffect(() => {
    let mounted = true;
    loadFinanceState()
      .then(({ state: loaded }) => {
        if (!mounted) return;
        const params = new URLSearchParams(window.location.search);
        const vmText = params.get('vm_text');
        if (vmText) {
          const parsed = parseSingleViettelNotification(vmText, loaded.transactions);
          if (parsed && !parsed.isDuplicate) {
            const newTx: Transaction = {
              id: generateId('tx'),
              title: parsed.title,
              amount: parsed.amount,
              type: parsed.type,
              category: parsed.category,
              date: parsed.date,
              note: parsed.note,
              source: 'viettel_money',
              externalRef: parsed.externalRef,
              createdAt: new Date().toISOString(),
            };
            const updated: FinanceState = {
              ...loaded,
              transactions: [newTx, ...loaded.transactions],
            };
            void saveFinanceState(updated);
            setState(updated);
            showToast(`Đã tự động ghi nhận: ${parsed.title}`);
          } else {
            setState(loaded);
            if (parsed?.isDuplicate) {
              showToast('Giao dịch Viettel Money này đã tồn tại (chống trùng).', 'info');
            }
          }
          window.history.replaceState({}, '', window.location.pathname);
        } else {
          setState(loaded);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(err instanceof Error ? err.message : 'Không thể tải dữ liệu tài chính.');
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [showToast]);

  const updateState = useCallback((updater: (prev: FinanceState) => FinanceState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void saveFinanceState(next);
      return next;
    });
  }, []);

  // Real-time SSE sync from local Webhook server (port 3001)
  useEffect(() => {
    const baseUrl = `${window.location.protocol}//${window.location.hostname}:3001`;
    let eventSource: EventSource | null = null;
    let cancelled = false;

    const mergeWebhookTransactions = (incoming: Transaction[]) => {
      if (incoming.length === 0) return;
      updateState((prev) => {
        const existingRefs = new Set(
          prev.transactions.map((t) => t.externalRef).filter(Boolean)
        );
        const fresh = incoming.filter(
          (t) => !t.externalRef || !existingRefs.has(t.externalRef)
        );
        if (fresh.length === 0) return prev;
        return {
          ...prev,
          transactions: [...fresh, ...prev.transactions],
        };
      });
    };

    // Fetch missed webhook transactions on startup
    fetch(`${baseUrl}/api/transactions`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.transactions) {
          mergeWebhookTransactions(data.transactions as Transaction[]);
        }
      })
      .catch(() => {
        // Webhook server optional
      });

    try {
      eventSource = new EventSource(`${baseUrl}/api/events`);
      eventSource.addEventListener('connected', () => {
        if (!cancelled) setRealtimeConnected(true);
      });
      eventSource.addEventListener('transaction_created', (event) => {
        if (cancelled) return;
        try {
          const tx = JSON.parse((event as MessageEvent).data) as Transaction;
          mergeWebhookTransactions([tx]);
          showToast(`Realtime: +1 giao dịch "${tx.title}"`);
        } catch {
          // Ignore malformed event
        }
      });
      eventSource.onerror = () => {
        if (!cancelled) setRealtimeConnected(false);
      };
    } catch {
      setRealtimeConnected(false);
    }

    return () => {
      cancelled = true;
      eventSource?.close();
    };
  }, [updateState, showToast]);

  // Supabase Realtime sync (24/7 Cloud DB when configured)
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || !isSupabaseConfigured) return;

    let cancelled = false;
    const mapRow = (row: Record<string, unknown>): Transaction => ({
      id: String(row.id),
      title: String(row.title),
      amount: Number(row.amount),
      type: row.type === 'income' ? 'income' : 'expense',
      category: String(row.category) as Transaction['category'],
      date: String(row.date),
      note: row.note ? String(row.note) : undefined,
      source: (row.source as Transaction['source']) ?? 'viettel_money',
      externalRef: row.external_ref ? String(row.external_ref) : undefined,
      createdAt: String(row.created_at ?? new Date().toISOString()),
    });

    const mergeCloud = (incoming: Transaction[]) => {
      if (incoming.length === 0) return;
      updateState((prev) => {
        const existingRefs = new Set(
          prev.transactions.map((t) => t.externalRef).filter(Boolean)
        );
        const existingIds = new Set(prev.transactions.map((t) => t.id));
        const fresh = incoming.filter(
          (t) =>
            !existingIds.has(t.id) &&
            (!t.externalRef || !existingRefs.has(t.externalRef))
        );
        if (fresh.length === 0) return prev;
        return { ...prev, transactions: [...fresh, ...prev.transactions] };
      });
    };

    const channel = supabase
      .channel('student-finance-transactions')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'transactions' },
        (payload) => {
          if (cancelled || !payload.new) return;
          const tx = mapRow(payload.new as Record<string, unknown>);
          mergeCloud([tx]);
          setRealtimeConnected(true);
          showToast(`Cloud Realtime: +1 giao dịch "${tx.title}"`);
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'transactions' },
        (payload) => {
          if (cancelled || !payload.old?.id) return;
          const deletedId = String(payload.old.id);
          updateState((prev) => ({
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== deletedId),
          }));
        }
      )
      .subscribe((status) => {
        if (!cancelled && status === 'SUBSCRIBED') {
          setRealtimeConnected(true);
        }
      });

    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [updateState, showToast]);

  // Theme sync
  useEffect(() => {
    if (!state) return;
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state?.settings.theme]);

  // Derived calculations
  const overall = useMemo(() => {
    if (!state) {
      return {
        allTimeIncome: 0,
        allTimeExpense: 0,
        totalSavings: 0,
        netBankTransferredToSavings: 0,
        currentBankBalance: 0,
        totalNetWorth: 0,
      };
    }
    return calculateOverallBalances(state);
  }, [state]);

  const budgetStatuses = useMemo(() => {
    if (!state) return [];
    return calculateBudgetStatuses(state.budgets, state.transactions, selectedMonth);
  }, [state, selectedMonth]);

  const availableMonths = useMemo(() => {
    const current = getMonthKey(new Date());
    if (!state) return [current];
    return getAvailableMonths(state.transactions, current);
  }, [state]);

  const dueRecurring = useMemo(() => {
    if (!state) return [];
    return getDueRecurringIncomes(state.recurringIncomes);
  }, [state]);

  // Handlers
  const openAddTransaction = (type: TransactionType = 'expense') => {
    setEditingTx(null);
    setTxDefaultType(type);
    setTxModalOpen(true);
  };

  const openEditTransaction = (tx: Transaction) => {
    setEditingTx(tx);
    setTxDefaultType(tx.type);
    setTxModalOpen(true);
  };

  const handleSaveTransaction = (
    data: Omit<Transaction, 'id' | 'createdAt'>,
    editingId?: string
  ) => {
    if (editingId) {
      let updatedTx: Transaction | null = null;
      updateState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((tx) => {
          if (tx.id !== editingId) return tx;
          updatedTx = { ...tx, ...data, isSample: false };
          return updatedTx;
        }),
      }));
      if (updatedTx) void upsertTransactionToDB(updatedTx);
      showToast('Đã cập nhật giao dịch thành công.');
    } else {
      const newTx: Transaction = {
        ...data,
        id: generateId('tx'),
        source: 'manual',
        createdAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        transactions: [newTx, ...prev.transactions],
      }));
      void upsertTransactionToDB(newTx);
      setSelectedMonth(getMonthKey(newTx.date));
      showToast('Đã thêm giao dịch mới.');
    }
  };

  const handleAddCashExpense = (data: {
    title: string;
    amount: number;
    category: ExpenseCategory;
  }) => {
    const newTx: Transaction = {
      id: generateId('tx'),
      title: data.title,
      amount: data.amount,
      type: 'expense',
      category: data.category,
      date: getTodayISO(),
      note: 'Chi tiêu tiền mặt trong ngày',
      source: 'manual',
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));
    void upsertTransactionToDB(newTx);
    setSelectedMonth(getMonthKey(newTx.date));
    showToast(`Đã ghi chi tiêu tiền mặt: ${data.title}`);
  };

  const handleDeleteTransaction = (id: string) => {
    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
    }));
    void deleteTransactionFromDB(id);
    showToast('Đã xóa giao dịch.', 'info');
  };

  const handleImportViettelMoney = (items: ParsedViettelTransaction[]) => {
    const newTxs: Transaction[] = items.map((item) => ({
      id: generateId('tx'),
      title: item.title,
      amount: item.amount,
      type: item.type,
      category: item.category,
      date: item.date,
      note: item.note,
      source: 'viettel_money',
      externalRef: item.externalRef,
      createdAt: new Date().toISOString(),
    }));
    updateState((prev) => ({
      ...prev,
      transactions: [...newTxs, ...prev.transactions],
    }));
    for (const tx of newTxs) {
      void upsertTransactionToDB(tx);
    }
    showToast(`Đã đồng bộ ${newTxs.length} giao dịch từ Viettel Money.`);
  };

  const handleSaveBudget = (budgetData: Omit<Budget, 'id'>, editingId?: string) => {
    if (editingId) {
      updateState((prev) => ({
        ...prev,
        budgets: prev.budgets.map((b) =>
          b.id === editingId ? { ...b, ...budgetData } : b
        ),
      }));
      showToast('Đã cập nhật ngân sách.');
    } else {
      const newBudget: Budget = {
        ...budgetData,
        id: generateId('budget'),
      };
      updateState((prev) => ({
        ...prev,
        budgets: [...prev.budgets, newBudget],
      }));
      showToast('Đã thêm ngân sách mới.');
    }
  };

  const handleDeleteBudget = (id: string) => {
    updateState((prev) => ({
      ...prev,
      budgets: prev.budgets.filter((b) => b.id !== id),
    }));
    showToast('Đã xóa ngân sách.', 'info');
  };

  const handleCreateGoal = (goalData: Omit<SavingsGoal, 'id' | 'createdAt'>) => {
    const newGoal: SavingsGoal = {
      ...goalData,
      id: generateId('goal'),
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      savingsGoals: [...prev.savingsGoals, newGoal],
    }));
    showToast('Đã tạo mục tiêu tiết kiệm mới.');
  };

  const handleDeleteGoal = (goalId: string) => {
    updateState((prev) => ({
      ...prev,
      savingsGoals: prev.savingsGoals.filter((g) => g.id !== goalId),
      savingsTransactions: prev.savingsTransactions.filter((st) => st.goalId !== goalId),
    }));
    showToast('Đã xóa mục tiêu tiết kiệm.', 'info');
  };

  const handleSavingsTransfer = (txData: Omit<SavingsTransaction, 'id' | 'createdAt'>) => {
    const newTransfer: SavingsTransaction = {
      ...txData,
      id: generateId('sav'),
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      savingsTransactions: [newTransfer, ...prev.savingsTransactions],
    }));
    showToast(
      txData.type === 'deposit'
        ? 'Đã nạp tiền vào quỹ tiết kiệm.'
        : 'Đã rút tiền từ quỹ tiết kiệm.'
    );
  };

  const handleConfirmRecurring = (item: RecurringIncome) => {
    const currentMonth = getMonthKey(new Date());
    if (item.lastConfirmedMonth === currentMonth) {
      showToast('Khoản thu này đã được xác nhận trong tháng này rồi.', 'info');
      return;
    }
    const newTx: Transaction = {
      id: generateId('tx'),
      title: item.title,
      amount: item.amount,
      type: 'income',
      category: item.category,
      date: getTodayISO(),
      note: `Thu nhập định kỳ tháng ${currentMonth}`,
      createdAt: new Date().toISOString(),
      source: 'recurring',
      recurringId: item.id,
    };
    updateState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
      recurringIncomes: prev.recurringIncomes.map((r) =>
        r.id === item.id ? { ...r, lastConfirmedMonth: currentMonth } : r
      ),
    }));
    void upsertTransactionToDB(newTx);
    setSelectedMonth(currentMonth);
    showToast(`Đã xác nhận nhận ${item.title}.`);
  };

  const handleSaveRecurring = (item: Omit<RecurringIncome, 'id'>, editingId?: string) => {
    if (editingId) {
      updateState((prev) => ({
        ...prev,
        recurringIncomes: prev.recurringIncomes.map((r) =>
          r.id === editingId ? { ...r, ...item } : r
        ),
      }));
    } else {
      const newRec: RecurringIncome = {
        ...item,
        id: generateId('rec'),
      };
      updateState((prev) => ({
        ...prev,
        recurringIncomes: [...prev.recurringIncomes, newRec],
      }));
    }
    showToast('Đã lưu khoản thu nhập định kỳ.');
  };

  const handleToggleRecurring = (id: string) => {
    updateState((prev) => ({
      ...prev,
      recurringIncomes: prev.recurringIncomes.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    }));
    showToast('Đã cập nhật trạng thái thu nhập định kỳ.', 'info');
  };

  const handleDeleteRecurring = (id: string) => {
    updateState((prev) => ({
      ...prev,
      recurringIncomes: prev.recurringIncomes.filter((r) => r.id !== id),
    }));
    showToast('Đã xóa khoản thu định kỳ.', 'info');
  };

  const handleUpdateSettings = (next: Partial<UserSettings>) => {
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...next },
    }));
    showToast('Đã lưu cài đặt.');
  };

  const handleClearSampleData = () => {
    updateState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => !tx.isSample),
    }));
    showToast('Đã xóa các giao dịch mẫu.', 'info');
  };

  const handleResetAllData = () => {
    const fresh = resetFinanceStorage();
    void saveFinanceState(fresh);
    setState(fresh);
    setSelectedMonth(getMonthKey(new Date()));
    showToast('Đã khôi phục dữ liệu mặc định và đồng bộ lên Supabase.', 'info');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f8f7] dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-200 border-t-emerald-600" />
          <p className="text-sm font-medium text-slate-500">Đang tải dữ liệu tài chính...</p>
        </div>
      </div>
    );
  }

  if (error || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f6f8f7] p-4 dark:bg-slate-950">
        <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm dark:border-rose-900 dark:bg-slate-900">
          <p className="text-base font-semibold text-rose-600">Đã xảy ra lỗi</p>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {error ?? 'Không thể khởi tạo ứng dụng.'}
          </p>
          <Button className="mt-4" onClick={() => window.location.reload()}>
            Tải lại trang
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#f6f8f7] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickAdd={() => openAddTransaction('expense')}
        theme={state.settings.theme}
        onToggleTheme={() =>
          handleUpdateSettings({
            theme: state.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        currentBankBalance={overall.currentBankBalance}
        totalNetWorth={overall.totalNetWorth}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Mở menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Wallet className="h-4 w-4" />
              </div>
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Student Finance
              </span>
            </div>
          </div>

          <Button size="sm" onClick={() => openAddTransaction('expense')}>
            <Plus className="h-4 w-4" />
            Thêm nhanh
          </Button>
        </header>

        {/* Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 sm:p-6 sm:pb-24 lg:p-8 lg:pb-8">
          {activeTab === 'dashboard' && (
            <DashboardPage
              state={state}
              selectedMonth={selectedMonth}
              availableMonths={availableMonths}
              onSelectMonth={setSelectedMonth}
              currentBankBalance={overall.currentBankBalance}
              totalSavings={overall.totalSavings}
              totalNetWorth={overall.totalNetWorth}
              budgetStatuses={budgetStatuses}
              dueRecurring={dueRecurring}
              onConfirmRecurring={handleConfirmRecurring}
              onNavigate={setActiveTab}
              onQuickAdd={() => openAddTransaction('expense')}
              onOpenViettelImport={() => setViettelModalOpen(true)}
              realtimeConnected={realtimeConnected}
              onAddCashExpense={handleAddCashExpense}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsPage
              transactions={state.transactions}
              availableMonths={availableMonths}
              selectedMonth={selectedMonth}
              onSelectMonth={setSelectedMonth}
              onOpenAdd={openAddTransaction}
              onOpenEdit={openEditTransaction}
              onDelete={handleDeleteTransaction}
              onOpenViettelImport={() => setViettelModalOpen(true)}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsPage
              selectedMonth={selectedMonth}
              budgetStatuses={budgetStatuses}
              onSaveBudget={handleSaveBudget}
              onDeleteBudget={handleDeleteBudget}
            />
          )}

          {activeTab === 'savings' && (
            <SavingsPage
              goals={state.savingsGoals}
              savingsTransactions={state.savingsTransactions}
              totalSavings={overall.totalSavings}
              currentBankBalance={overall.currentBankBalance}
              onCreateGoal={handleCreateGoal}
              onDeleteGoal={handleDeleteGoal}
              onSavingsTransfer={handleSavingsTransfer}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsPage state={state} selectedMonth={selectedMonth} />
          )}

          {activeTab === 'settings' && (
            <SettingsPage
              state={state}
              onUpdateSettings={handleUpdateSettings}
              onSaveRecurring={handleSaveRecurring}
              onToggleRecurring={handleToggleRecurring}
              onDeleteRecurring={handleDeleteRecurring}
              onConfirmRecurring={handleConfirmRecurring}
              onClearSampleData={handleClearSampleData}
              onResetAllData={handleResetAllData}
              onNavigate={setActiveTab}
              realtimeConnected={realtimeConnected}
              onTestWebhookSuccess={(msg) => showToast(msg)}
            />
          )}
        </main>
      </div>

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSave={handleSaveTransaction}
        editingTransaction={editingTx}
        defaultType={txDefaultType}
      />

      <ViettelMoneyImportModal
        open={viettelModalOpen}
        onClose={() => setViettelModalOpen(false)}
        existingTransactions={state.transactions}
        onImport={handleImportViettelMoney}
      />

      {/* Mobile Bottom Navigation Bar (iPhone-friendly) */}
      <nav className="fixed right-0 bottom-0 left-0 z-30 flex items-center justify-around border-t border-slate-200/80 bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-900/95">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'dashboard'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span>Tổng quan</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('transactions')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'transactions'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <ArrowLeftRight className="h-5 w-5" />
          <span>Giao dịch</span>
        </button>

        <button
          type="button"
          onClick={() => openAddTransaction('expense')}
          className="flex h-11 w-11 -translate-y-2 items-center justify-center rounded-full bg-emerald-600 text-white shadow-md active:scale-95 cursor-pointer"
          aria-label="Thêm giao dịch nhanh"
        >
          <Plus className="h-6 w-6" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('budgets')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'budgets'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <PieChart className="h-5 w-5" />
          <span>Ngân sách</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('savings')}
          className={`flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-medium cursor-pointer ${
            activeTab === 'savings'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <PiggyBank className="h-5 w-5" />
          <span>Tiết kiệm</span>
        </button>
      </nav>

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;
