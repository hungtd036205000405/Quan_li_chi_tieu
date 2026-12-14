import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Database,
  Download,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import { INCOME_CATEGORIES } from '../data/defaultData';
import { exportTransactionsToCSV } from '../lib/financeCalculations';
import { formatVND, getMonthKey } from '../lib/utils';
import { isSupabaseConfigured } from '../services/supabaseClient';
import type {
  FinanceState,
  IncomeCategory,
  NavTab,
  RecurringIncome,
  UserSettings,
} from '../types/finance';
import { Card, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';

interface SettingsPageProps {
  state: FinanceState;
  onUpdateSettings: (next: Partial<UserSettings>) => void;
  onSaveRecurring: (item: Omit<RecurringIncome, 'id'>, editingId?: string) => void;
  onToggleRecurring: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onConfirmRecurring: (item: RecurringIncome) => void;
  onClearSampleData: () => void;
  onResetAllData: () => void;
  onNavigate: (tab: NavTab) => void;
  realtimeConnected: boolean;
  onTestWebhookSuccess: (msg: string) => void;
}

export function SettingsPage({
  state,
  onUpdateSettings,
  onSaveRecurring,
  onToggleRecurring,
  onDeleteRecurring,
  onConfirmRecurring,
  onClearSampleData,
  onResetAllData,
  onNavigate,
  realtimeConnected,
  onTestWebhookSuccess,
}: SettingsPageProps) {
  const { settings, recurringIncomes } = state;

  const [name, setName] = useState(settings.name);
  const [university, setUniversity] = useState(settings.university);
  const [initialBankBalance, setInitialBankBalance] = useState(
    String(settings.initialBankBalance)
  );
  const [defaultParentSupport, setDefaultParentSupport] = useState(
    String(settings.defaultParentSupport)
  );
  const [defaultTutorIncome, setDefaultTutorIncome] = useState(
    String(settings.defaultTutorIncome)
  );
  const [budgetStartDay, setBudgetStartDay] = useState(String(settings.budgetStartDay));
  const [monthlyExpenseAlertLimit, setMonthlyExpenseAlertLimit] = useState(
    String(settings.monthlyExpenseAlertLimit ?? 2_800_000)
  );
  const [dailyExpenseLimit, setDailyExpenseLimit] = useState(
    String(settings.dailyExpenseLimit ?? 70_000)
  );

  const [recModalOpen, setRecModalOpen] = useState(false);
  const [recTitle, setRecTitle] = useState('');
  const [recCategory, setRecCategory] = useState<IncomeCategory>('Bố mẹ gửi');
  const [recAmount, setRecAmount] = useState('');
  const [recDay, setRecDay] = useState('5');
  const [recNote, setRecNote] = useState('');

  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const webhookUrl =
    isSupabaseConfigured && supabaseUrl
      ? `${supabaseUrl.replace(/\/$/, '')}/functions/v1/viettel-money-webhook`
      : `${window.location.protocol}//${window.location.hostname}:3001/api/viettel-money/webhook`;

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `TK Viettel Money -35.000 VND. ND: Cơm trưa thử nghiệm (${new Date().toLocaleTimeString('vi-VN')})`,
        }),
      });
      if (res.ok) {
        onTestWebhookSuccess('Đã gửi Webhook thử nghiệm! Kiểm tra Dashboard hoặc Giao dịch.');
      }
    } catch {
      // Handled silently if server offline
    } finally {
      setTestingWebhook(false);
    }
  };

  const currentMonth = getMonthKey(new Date());

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      name: name.trim() || 'Sinh viên',
      university: university.trim() || 'Đại học',
      initialBankBalance: Math.max(0, Number(initialBankBalance) || 0),
      defaultParentSupport: Math.max(0, Number(defaultParentSupport) || 0),
      defaultTutorIncome: Math.max(0, Number(defaultTutorIncome) || 0),
      budgetStartDay: Math.min(28, Math.max(1, Number(budgetStartDay) || 1)),
      monthlyExpenseAlertLimit: Math.max(0, Number(monthlyExpenseAlertLimit) || 2_800_000),
      dailyExpenseLimit: Math.max(0, Number(dailyExpenseLimit) || 70_000),
    });
  };

  const handleAddRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(recAmount);
    const day = Math.min(28, Math.max(1, Number(recDay) || 1));
    if (!recTitle.trim() || !amt || amt <= 0) return;

    onSaveRecurring({
      title: recTitle.trim(),
      category: recCategory,
      amount: amt,
      dayOfMonth: day,
      enabled: true,
      note: recNote.trim() || undefined,
    });
    setRecTitle('');
    setRecAmount('');
    setRecDay('5');
    setRecNote('');
    setRecModalOpen(false);
  };

  const handleExportCSV = () => {
    const csv = exportTransactionsToCSV(state.transactions);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student-finance-du-lieu.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const hasSampleTransactions = state.transactions.some((t) => t.isSample);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Thu nhập định kỳ & Cài đặt
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Quản lý nguồn thu hàng tháng, thông tin cá nhân và cấu hình ứng dụng
        </p>
      </div>

      {/* Real-time Webhook & iPhone 13 Shortcuts Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <CardTitle>Đồng bộ thời gian thực (Webhook + iPhone 13)</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nhận giao dịch tức thì qua SSE mà không cần tải lại trang
              </p>
            </div>
          </div>
          <Badge variant={realtimeConnected ? 'success' : 'warning'}>
            {realtimeConnected ? 'Đang kết nối Realtime' : 'Server Webhook chưa chạy'}
          </Badge>
        </CardHeader>

        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
            <p className="font-semibold text-slate-800 dark:text-slate-100">
              Endpoint nhận Webhook (POST JSON):
            </p>
            <code className="mt-1 block break-all rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-emerald-700 dark:bg-slate-900 dark:text-emerald-300">
              {webhookUrl}
            </code>
          </div>

          <ul className="list-disc space-y-1 pl-4">
            <li>
              <strong>Lưu ý trên iPhone 13 (iOS):</strong> Apple không cho phép Phím tắt (Shortcuts) tự động chạy ngầm từ thông báo của app bên thứ 3.
            </li>
            <li>
              <strong>Cách chạy tự động:</strong> Bật thông báo biến động số dư qua <strong>SMS hoặc Email</strong> để iOS Automation tự gửi <code className="rounded bg-slate-100 px-1 dark:bg-slate-800">POST {`{ "text": "nội dung" }`}</code> tới URL trên, hoặc gán phím tắt vào <strong>Chạm 2 lần mặt lưng (Back Tap)</strong> sau khi giao dịch trên Viettel Money.
            </li>
          </ul>

          <div className="pt-1">
            <Button
              size="sm"
              variant="secondary"
              disabled={!realtimeConnected || testingWebhook}
              onClick={handleTestWebhook}
            >
              {testingWebhook ? 'Đang gửi...' : 'Gửi thử Webhook thời gian thực'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Recurring Income Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <CardTitle>Quản lý thu nhập định kỳ hàng tháng</CardTitle>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Thu nhập định kỳ chỉ được cộng vào số dư khi bạn xác nhận đã nhận tiền
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => setRecModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Thêm khoản thu
          </Button>
        </CardHeader>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recurringIncomes.map((item) => {
            const confirmedThisMonth = item.lastConfirmedMonth === currentMonth;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </span>
                    <Badge variant="info">{item.category}</Badge>
                    <Badge variant={item.enabled ? 'success' : 'default'}>
                      {item.enabled ? `Ngày ${item.dayOfMonth} hàng tháng` : 'Đang tắt'}
                    </Badge>
                    {confirmedThisMonth && (
                      <Badge variant="success">Đã nhận tháng này</Badge>
                    )}
                  </div>
                  {item.note && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.note}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    +{formatVND(item.amount)}
                  </span>

                  {item.enabled && !confirmedThisMonth && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onConfirmRecurring(item)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Xác nhận đã nhận
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onToggleRecurring(item.id)}
                  >
                    {item.enabled ? 'Tắt' : 'Bật'}
                  </Button>

                  <button
                    type="button"
                    onClick={() => onDeleteRecurring(item.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 cursor-pointer"
                    title="Xóa"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Personal & Financial Settings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <CardTitle>Thông tin cá nhân & Số dư ban đầu</CardTitle>
            </div>
          </CardHeader>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Tên hiển thị
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Trường đại học
                </label>
                <input
                  type="text"
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Số dư tài khoản ngân hàng ban đầu (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={100000}
                value={initialBankBalance}
                onChange={(e) => setInitialBankBalance(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Mặc định của bạn: 6.000.000đ tiền mặt trong tài khoản bank.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Bố mẹ gửi mặc định/tháng
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={defaultParentSupport}
                  onChange={(e) => setDefaultParentSupport(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Thu nhập gia sư mặc định/tháng
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={defaultTutorIncome}
                  onChange={(e) => setDefaultTutorIncome(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Ngày bắt đầu chu kỳ (1 - 28)
                </label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={budgetStartDay}
                  onChange={(e) => setBudgetStartDay(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Ngưỡng cảnh báo chi/tháng (VNĐ)
                </label>
                <input
                  type="number"
                  min={0}
                  step={100000}
                  value={monthlyExpenseAlertLimit}
                  onChange={(e) => setMonthlyExpenseAlertLimit(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Hạn mức chi tiêu mỗi ngày (VNĐ)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={dailyExpenseLimit}
                onChange={(e) => setDailyExpenseLimit(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onNavigate('budgets')}
              >
                Chỉnh sửa ngân sách
              </Button>
              <Button type="submit">Lưu cài đặt</Button>
            </div>
          </form>
        </Card>

        {/* Appearance, Storage & Data Management */}
        <Card className="flex flex-col justify-between space-y-5">
          <div className="space-y-5">
            <CardHeader className="mb-0">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                <CardTitle>Giao diện & Dữ liệu</CardTitle>
              </div>
            </CardHeader>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Chế độ giao diện
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chuyển đổi giữa giao diện sáng và tối
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  onUpdateSettings({
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
              >
                {settings.theme === 'dark' ? (
                  <>
                    <Sun className="h-4 w-4 text-amber-500" />
                    Sáng
                  </>
                ) : (
                  <>
                    <Moon className="h-4 w-4 text-slate-600" />
                    Tối
                  </>
                )}
              </Button>
            </div>

            <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  Lưu trữ dữ liệu
                </p>
                <Badge variant={isSupabaseConfigured ? 'success' : 'info'}>
                  {isSupabaseConfigured ? 'Supabase + LocalStorage' : 'LocalStorage (Offline)'}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {isSupabaseConfigured
                  ? 'Đã kết nối Supabase để đồng bộ dữ liệu.'
                  : 'Đang lưu trực tiếp trên trình duyệt. Có thể kết nối Supabase bằng biến môi trường VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY.'}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="outline"
              className="w-full justify-start"
              onClick={handleExportCSV}
            >
              <Download className="h-4 w-4" />
              Xuất dữ liệu giao dịch (CSV)
            </Button>

            {hasSampleTransactions && (
              <Button
                variant="secondary"
                className="w-full justify-start"
                onClick={() => setConfirmClearSample(true)}
              >
                <Trash2 className="h-4 w-4" />
                Xóa giao dịch mẫu (giữ lại 6tr bank & 1 chỉ vàng)
              </Button>
            )}

            <Button
              variant="outline"
              className="w-full justify-start text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
              onClick={() => setConfirmResetAll(true)}
            >
              <RotateCcw className="h-4 w-4" />
              Khôi phục dữ liệu mặc định ban đầu
            </Button>
          </div>
        </Card>
      </div>

      {/* Add Recurring Modal */}
      <Modal
        open={recModalOpen}
        onClose={() => setRecModalOpen(false)}
        title="Thêm khoản thu nhập định kỳ"
      >
        <form onSubmit={handleAddRecurring} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Tên khoản thu *
            </label>
            <input
              type="text"
              value={recTitle}
              onChange={(e) => setRecTitle(e.target.value)}
              placeholder="Ví dụ: Học bổng khuyến khích"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Danh mục
              </label>
              <select
                value={recCategory}
                onChange={(e) => setRecCategory(e.target.value as IncomeCategory)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {INCOME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
                Ngày nhận hàng tháng (1-28)
              </label>
              <input
                type="number"
                min={1}
                max={28}
                value={recDay}
                onChange={(e) => setRecDay(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Số tiền (VNĐ) *
            </label>
            <input
              type="number"
              min={1000}
              step={50000}
              value={recAmount}
              onChange={(e) => setRecAmount(e.target.value)}
              placeholder="1500000"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300">
              Ghi chú
            </label>
            <input
              type="text"
              value={recNote}
              onChange={(e) => setRecNote(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRecModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">Thêm khoản thu</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={confirmClearSample}
        onClose={() => setConfirmClearSample(false)}
        onConfirm={onClearSampleData}
        title="Xóa các giao dịch mẫu"
        description="Các giao dịch mẫu minh họa sẽ bị xóa để bạn bắt đầu ghi chép thực tế. Số dư ban đầu 6.000.000đ và 1 chỉ vàng (13.500.000đ) vẫn được giữ nguyên."
        confirmText="Xóa giao dịch mẫu"
      />

      <ConfirmDialog
        open={confirmResetAll}
        onClose={() => setConfirmResetAll(false)}
        onConfirm={onResetAllData}
        title="Khôi phục dữ liệu mặc định"
        description="Toàn bộ giao dịch, ngân sách và mục tiêu hiện tại sẽ được đặt lại về trạng thái ban đầu. Bạn có chắc chắn không?"
        confirmText="Khôi phục"
      />
    </div>
  );
}
