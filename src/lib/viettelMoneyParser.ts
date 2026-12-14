import type {
  ExpenseCategory,
  IncomeCategory,
  Transaction,
  TransactionCategory,
  TransactionType,
} from '../types/finance';

export interface ParsedViettelTransaction {
  title: string;
  amount: number;
  type: TransactionType;
  category: TransactionCategory;
  date: string; // YYYY-MM-DD
  note: string;
  externalRef: string;
  isDuplicate: boolean;
}

const INCOME_RULES: Array<{ keywords: string[]; category: IncomeCategory }> = [
  {
    keywords: ['bo me', 'bố mẹ', 'ba gui', 'mẹ gửi', 'me gui', 'gia dinh', 'gia đình', 'phu huynh'],
    category: 'Bố mẹ gửi',
  },
  {
    keywords: ['gia su', 'gia sư', 'day them', 'dạy thêm', 'luong day', 'lương dạy'],
    category: 'Gia sư',
  },
];

const EXPENSE_RULES: Array<{ keywords: string[]; category: ExpenseCategory }> = [
  {
    keywords: [
      'com', 'cơm', 'bun', 'bún', 'pho', 'phở', 'banh', 'bánh',
      'tra sua', 'trà sữa', 'cafe', 'cà phê', 'coffee', 'highlands',
      'grabfood', 'shopeefood', 'befood', 'an uong', 'ăn uống',
      'circle k', 'winmart', 'bach hoa', 'bách hóa', 'coop', 'cantin',
    ],
    category: 'Ăn uống',
  },
  {
    keywords: ['tien dien', 'tiền điện', 'evn', 'dien luc', 'điện lực'],
    category: 'Tiền điện',
  },
  {
    keywords: ['xang', 'xăng', 'petrolimex', 'pvoil', 'grab', 'be ', 'xanh sm', 'gui xe', 'gửi xe'],
    category: 'Xăng xe',
  },
  {
    keywords: ['shopee', 'lazada', 'tiki', 'tiktok', 'mua sam', 'mua sắm', 'quan ao', 'quần áo'],
    category: 'Mua sắm',
  },
  {
    keywords: ['sach', 'sách', 'in an', 'in ấn', 'photo', 'hoc phi', 'học phí', 'tai lieu', 'tài liệu'],
    category: 'Học tập',
  },
  {
    keywords: ['cgv', 'lotte', 'phim', 'netflix', 'spotify', 'game', 'giai tri', 'giải trí'],
    category: 'Giải trí',
  },
  {
    keywords: ['thuoc', 'thuốc', 'pharmacity', 'long chau', 'long châu', 'benh vien', 'bệnh viện', 'kham', 'khám'],
    category: 'Y tế',
  },
];

export function autoCategorizeViettelTransaction(
  description: string,
  type: TransactionType
): TransactionCategory {
  const normalized = description.toLowerCase();
  if (type === 'income') {
    for (const rule of INCOME_RULES) {
      if (rule.keywords.some((kw) => normalized.includes(kw))) {
        return rule.category;
      }
    }
    return 'Thu nhập khác';
  }

  for (const rule of EXPENSE_RULES) {
    if (rule.keywords.some((kw) => normalized.includes(kw))) {
      return rule.category;
    }
  }
  return 'Chi phí khác';
}

export function buildExternalRef(
  date: string,
  amount: number,
  type: TransactionType,
  title: string,
  explicitRef?: string
): string {
  if (explicitRef && explicitRef.trim()) {
    return `vm_${explicitRef.trim()}`;
  }
  const cleanTitle = title.toLowerCase().replace(/\s+/g, ' ').trim();
  return `vm_${date}_${type}_${amount}_${cleanTitle}`;
}

function normalizeDate(raw: string): string | null {
  const trimmed = raw.trim();
  // YYYY-MM-DD
  const isoMatch = trimmed.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = trimmed.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }
  return null;
}

function parseAmount(raw: string): { amount: number; signHint: TransactionType | null } {
  const trimmed = raw.trim();
  const signHint: TransactionType | null = trimmed.startsWith('+')
    ? 'income'
    : trimmed.startsWith('-')
      ? 'expense'
      : null;
  const digits = trimmed.replace(/[^\d]/g, '');
  return { amount: Number(digits) || 0, signHint };
}

function splitCSVLine(line: string): string[] {
  const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

/**
 * Parses exported Viettel Money CSV/TSV or pasted lines.
 * Expected flexible columns:
 * - Date, Description/Title, Amount, [Type], [RefCode]
 * Or simple pasted line: "14/12/2026 | Cơm ký túc xá | -70.000"
 */
export function parseViettelMoneyText(
  rawText: string,
  existingTransactions: Transaction[]
): ParsedViettelTransaction[] {
  const existingRefs = new Set<string>();
  for (const tx of existingTransactions) {
    if (tx.externalRef) existingRefs.add(tx.externalRef);
    existingRefs.add(buildExternalRef(tx.date, tx.amount, tx.type, tx.title));
  }

  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed: ParsedViettelTransaction[] = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    // Skip header row if detected
    if (
      idx === 0 &&
      /ngày|date|thời gian/i.test(line) &&
      /số tiền|amount|nội dung|mô tả/i.test(line)
    ) {
      continue;
    }

    const cols = line.includes('|')
      ? line.split('|').map((c) => c.trim())
      : splitCSVLine(line);

    if (cols.length < 3) continue;

    // Find date column
    let date: string | null = null;
    let dateIdx = -1;
    for (let i = 0; i < cols.length; i++) {
      const d = normalizeDate(cols[i]);
      if (d) {
        date = d;
        dateIdx = i;
        break;
      }
    }
    if (!date) continue;

    // Find amount column (prefer column with digits & optional +/-/đ)
    let amount = 0;
    let signHint: TransactionType | null = null;
    let amountIdx = -1;
    for (let i = 0; i < cols.length; i++) {
      if (i === dateIdx) continue;
      if (/^[+-]?[\d.,\s]+(đ|vnd|vnđ)?$/i.test(cols[i]) && /\d/.test(cols[i])) {
        const res = parseAmount(cols[i]);
        if (res.amount > 0) {
          amount = res.amount;
          signHint = res.signHint;
          amountIdx = i;
          break;
        }
      }
    }
    if (!amount || amount <= 0) continue;

    // Remaining descriptive columns
    const otherCols = cols.filter((_, i) => i !== dateIdx && i !== amountIdx);
    const typeCol = otherCols.find((c) => /^(thu|chi|income|expense|nhận|chuyển)$/i.test(c));
    const titleCol =
      otherCols.find((c) => c !== typeCol && c.length > 1) ?? 'Giao dịch Viettel Money';
    const refCol = otherCols.find(
      (c) => c !== typeCol && c !== titleCol && /^[A-Z0-9_-]{6,}$/i.test(c)
    );

    let type: TransactionType = signHint ?? 'expense';
    if (typeCol) {
      if (/^(thu|income|nhận)$/i.test(typeCol)) type = 'income';
      if (/^(chi|expense|chuyển)$/i.test(typeCol)) type = 'expense';
    } else if (/nhận tiền|bố mẹ|gia sư|lương/i.test(titleCol)) {
      type = signHint ?? 'income';
    }

    const category = autoCategorizeViettelTransaction(titleCol, type);
    const externalRef = buildExternalRef(date, amount, type, titleCol, refCol);
    const isDuplicate =
      existingRefs.has(externalRef) ||
      existingRefs.has(buildExternalRef(date, amount, type, titleCol));

    parsed.push({
      title: titleCol,
      amount,
      type,
      category,
      date,
      note: 'Đồng bộ từ lịch sử Viettel Money',
      externalRef,
      isDuplicate,
    });
  }

  return parsed;
}

/**
 * Parses a single Viettel Money SMS / iOS notification text, e.g.:
 * "TK ViettelPay -35.000 VND luc 14/12/2026. ND: Com trua ky tuc xa"
 * or "+3.000.000đ Bố mẹ gửi"
 */
export function parseSingleViettelNotification(
  text: string,
  existingTransactions: Transaction[]
): ParsedViettelTransaction | null {
  const cleaned = text.trim();
  if (!cleaned) return null;

  const amountMatch = cleaned.match(/([+-]?)\s*(\d[\d.,]{2,})\s*(đ|d|vnd|vnđ)?/i);
  if (!amountMatch) return null;

  const sign = amountMatch[1];
  const numeric = Number(amountMatch[2].replace(/[^\d]/g, ''));
  if (!numeric || numeric <= 0) return null;

  const dateMatch =
    cleaned.match(/(\d{4})-(\d{1,2})-(\d{1,2})/) ??
    cleaned.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);

  let date = new Date().toISOString().slice(0, 10);
  if (dateMatch) {
    if (dateMatch[1].length === 4) {
      date = `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
    } else {
      date = `${dateMatch[3]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}`;
    }
  }

  let type: TransactionType = sign === '+' ? 'income' : 'expense';
  if (!sign && /nhận|cộng|\+|bố mẹ|gia sư/i.test(cleaned)) {
    type = 'income';
  }

  const ndMatch = cleaned.match(/\b(?:ND|Nội dung|noi dung)[:\s]+(.+)$/i);
  const title = (ndMatch ? ndMatch[1] : cleaned.replace(amountMatch[0], '')).trim() || 'Giao dịch Viettel Money';

  const category = autoCategorizeViettelTransaction(title, type);
  const externalRef = buildExternalRef(date, numeric, type, title);

  const isDuplicate = existingTransactions.some(
    (tx) =>
      tx.externalRef === externalRef ||
      buildExternalRef(tx.date, tx.amount, tx.type, tx.title) === externalRef
  );

  return {
    title: title.slice(0, 80),
    amount: numeric,
    type,
    category,
    date,
    note: 'Đồng bộ nhanh từ thông báo Viettel Money',
    externalRef,
    isDuplicate,
  };
}

