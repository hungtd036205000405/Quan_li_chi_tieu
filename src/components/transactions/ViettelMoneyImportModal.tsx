import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Upload, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  type ParsedViettelTransaction,
  parseViettelMoneyText,
} from '../../lib/viettelMoneyParser';
import { formatShortDate, formatVND, getTodayISO } from '../../lib/utils';
import type { Transaction } from '../../types/finance';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface ViettelMoneyImportModalProps {
  open: boolean;
  onClose: () => void;
  existingTransactions: Transaction[];
  onImport: (items: ParsedViettelTransaction[]) => void;
}

const SAMPLE_VIETTEL_TEXT = `Ngày,Nội dung giao dịch,Số tiền,Mã tham chiếu
${getTodayISO()},Bố mẹ gửi tiền sinh hoạt,+3000000,VM20261201
${getTodayISO()},Cơm trưa ký túc xá,-35000,VM20261202
${getTodayISO()},Đổ xăng Petrolimex,-50000,VM20261203
${getTodayISO()},Lương gia sư tuần 2,+1000000,VM20261204`;

export function ViettelMoneyImportModal({
  open,
  onClose,
  existingTransactions,
  onImport,
}: ViettelMoneyImportModalProps) {
  const [rawText, setRawText] = useState('');

  const parsedItems = useMemo(
    () => parseViettelMoneyText(rawText, existingTransactions),
    [rawText, existingTransactions]
  );

  const validItems = parsedItems.filter((i) => !i.isDuplicate);
  const duplicateCount = parsedItems.length - validItems.length;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawText(reader.result);
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleConfirmImport = () => {
    if (validItems.length === 0) return;
    onImport(validItems);
    setRawText('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Đồng bộ lịch sử Viettel Money"
      subtitle="Tải file CSV xuất từ Viettel Money hoặc dán lịch sử giao dịch — tự động phân loại & chống trùng lặp"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Upload className="h-4 w-4 text-emerald-600" />
            <span>Chọn file CSV / TXT</span>
            <input
              type="file"
              accept=".csv,.txt,.tsv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setRawText(SAMPLE_VIETTEL_TEXT)}
          >
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            Dán mẫu Viettel Money để thử
          </Button>
        </div>

        <div>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={`Dán dữ liệu CSV hoặc từng dòng theo định dạng:\n14/12/2026, Cơm ký túc xá, -35000\n14/12/2026, Bố mẹ gửi tiền, +3000000`}
            className="w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          />
        </div>

        {/* Preview */}
        {parsedItems.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Nhận diện được {parsedItems.length} giao dịch
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="success">
                  <CheckCircle2 className="h-3 w-3" />
                  {validItems.length} hợp lệ
                </Badge>
                {duplicateCount > 0 && (
                  <Badge variant="warning">
                    <AlertCircle className="h-3 w-3" />
                    {duplicateCount} trùng lặp (tự bỏ qua)
                  </Badge>
                )}
              </div>
            </div>

            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2">Ngày</th>
                    <th className="px-3 py-2">Nội dung</th>
                    <th className="px-3 py-2">Phân loại tự động</th>
                    <th className="px-3 py-2 text-right">Số tiền</th>
                    <th className="px-3 py-2 text-right">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {parsedItems.map((item, idx) => (
                    <tr
                      key={`${item.externalRef}_${idx}`}
                      className={item.isDuplicate ? 'opacity-50' : ''}
                    >
                      <td className="px-3 py-2 whitespace-nowrap">
                        {formatShortDate(item.date)}
                      </td>
                      <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={item.type === 'income' ? 'success' : 'default'}>
                          {item.category}
                        </Badge>
                      </td>
                      <td
                        className={`px-3 py-2 text-right font-semibold whitespace-nowrap ${
                          item.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {item.type === 'income' ? '+' : '-'}
                        {formatVND(item.amount)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {item.isDuplicate ? (
                          <Badge variant="warning">Trùng</Badge>
                        ) : (
                          <Badge variant="success">Mới</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Đóng
          </Button>
          <Button disabled={validItems.length === 0} onClick={handleConfirmImport}>
            Nhập {validItems.length} giao dịch mới
          </Button>
        </div>
      </div>
    </Modal>
  );
}
