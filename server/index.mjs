import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'webhook-transactions.json');
const PORT = Number(process.env.WEBHOOK_PORT || 3001);

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_FILE)) {
  fs.writeFileSync(DATA_FILE, '[]', 'utf8');
}

/** @type {Set<http.ServerResponse>} */
const sseClients = new Set();

function readStoredTransactions() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredTransactions(list) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(list, null, 2), 'utf8');
}

function autoCategorize(description, type) {
  const s = (description || '').toLowerCase();
  if (type === 'income') {
    if (/(bo me|bố mẹ|ba gui|mẹ gửi|me gui|gia dinh|gia đình|phu huynh)/.test(s)) {
      return 'Bố mẹ gửi';
    }
    if (/(gia su|gia sư|day them|dạy thêm|luong day|lương dạy)/.test(s)) {
      return 'Gia sư';
    }
    return 'Thu nhập khác';
  }
  if (/(com|cơm|bun|bún|pho|phở|banh|bánh|tra sua|trà sữa|cafe|cà phê|grabfood|shopeefood|an uong|ăn uống|circle k|winmart)/.test(s)) {
    return 'Ăn uống';
  }
  if (/(tien dien|tiền điện|evn|điện lực)/.test(s)) return 'Tiền điện';
  if (/(xang|xăng|petrolimex|pvoil|grab|xanh sm|gui xe|gửi xe)/.test(s)) return 'Xăng xe';
  if (/(shopee|lazada|tiki|tiktok|mua sam|mua sắm)/.test(s)) return 'Mua sắm';
  if (/(sach|sách|in an|in ấn|hoc phi|học phí|tai lieu|tài liệu)/.test(s)) return 'Học tập';
  if (/(cgv|lotte|phim|netflix|spotify|game|giai tri|giải trí)/.test(s)) return 'Giải trí';
  if (/(thuoc|thuốc|pharmacity|long chau|long châu|benh vien|bệnh viện|kham|khám)/.test(s)) return 'Y tế';
  return 'Chi phí khác';
}

function parseNotificationPayload(bodyObj) {
  // Structured JSON support
  if (bodyObj && typeof bodyObj === 'object' && bodyObj.amount && bodyObj.title) {
    const amount = Number(String(bodyObj.amount).replace(/[^\d]/g, ''));
    const type = bodyObj.type === 'income' ? 'income' : 'expense';
    const date = bodyObj.date || new Date().toISOString().slice(0, 10);
    const title = String(bodyObj.title).trim();
    const category = bodyObj.category || autoCategorize(title, type);
    const externalRef = bodyObj.ref
      ? `vm_${String(bodyObj.ref).trim()}`
      : `vm_${date}_${type}_${amount}_${title.toLowerCase().replace(/\s+/g, ' ').trim()}`;
    return { title, amount, type, category, date, externalRef };
  }

  // Raw notification / SMS text support
  const rawText = typeof bodyObj === 'string' ? bodyObj : String(bodyObj?.text || '');
  const cleaned = rawText.trim();
  if (!cleaned) return null;

  // Remove account number prefix like "TK 03xxxx" or "TK ViettelPay 9704...4690" and trailing "So du..."
  const withoutAccount = cleaned.replace(
    /\b(?:TK|So TK|STK|Tai khoan)\b[\s\S]*?(?=\b(?:GD|So du|SD)\b|[+-]\s*\d)/i,
    ' '
  );
  const txPart = withoutAccount.split(/\b(?:So du|SD|Số dư)\b/i)[0] || withoutAccount;

  const amountMatch =
    txPart.match(/([+-])\s*(\d[\d.,]*)\s*(?:đ|d|vnd|vnđ)?/i) ||
    txPart.match(/()\b(\d[\d.,]{2,})\s*(?:đ|vnd|vnđ)\b/i);
  if (!amountMatch) return null;

  const sign = amountMatch[1];
  const amount = Number(amountMatch[2].replace(/[^\d]/g, ''));
  if (!amount || amount <= 0) return null;

  const dateMatch =
    cleaned.match(/(\d{4})-(\d{1,2})-(\d{1,2})/) ||
    cleaned.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/);

  let date = new Date().toISOString().slice(0, 10);
  if (dateMatch) {
    if (dateMatch[1].length === 4) {
      date = `${dateMatch[1]}-${dateMatch[2].padStart(2, '0')}-${dateMatch[3].padStart(2, '0')}`;
    } else {
      const year = dateMatch[3].length === 2 ? `20${dateMatch[3]}` : dateMatch[3];
      date = `${year}-${dateMatch[2].padStart(2, '0')}-${dateMatch[1].padStart(2, '0')}`;
    }
  }

  let type = sign === '+' ? 'income' : 'expense';
  if (!sign && /(nhận|cộng|\+|bố mẹ|gia sư)/i.test(cleaned)) {
    type = 'income';
  }

  const ndMatch = cleaned.match(/\b(?:ND|Nội dung|noi dung)[:\s]+(.+)$/i);
  const title =
    (ndMatch ? ndMatch[1] : cleaned.replace(amountMatch[0], '')).trim().slice(0, 80) ||
    'Giao dịch Viettel Money';

  const category = autoCategorize(title, type);
  const externalRef = `vm_${date}_${type}_${amount}_${title.toLowerCase().replace(/\s+/g, ' ').trim()}`;

  return { title, amount, type, category, date, externalRef };
}

function broadcastSSE(eventName, payload) {
  const data = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

function sendJson(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(obj));
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    });
    res.end();
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/health') {
    sendJson(res, 200, { ok: true, clients: sseClients.size });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/transactions') {
    sendJson(res, 200, { transactions: readStoredTransactions() });
    return;
  }

  if (req.method === 'GET' && url.pathname === '/api/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    sseClients.add(res);

    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
    return;
  }

  if (req.method === 'POST' && url.pathname === '/api/viettel-money/webhook') {
    let rawBody = '';
    req.on('data', (chunk) => {
      rawBody += chunk;
      if (rawBody.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      console.log('[Webhook] Received:', rawBody);
      let bodyObj = rawBody;
      try {
        bodyObj = JSON.parse(rawBody);
      } catch {
        // Keep as plain text
      }

      const parsed = parseNotificationPayload(bodyObj);
      if (!parsed) {
        sendJson(res, 400, {
          ok: false,
          error: 'Không đọc được số tiền hoặc nội dung giao dịch từ payload.',
        });
        return;
      }

      const existing = readStoredTransactions();
      const duplicate = existing.some((t) => t.externalRef === parsed.externalRef);
      if (duplicate) {
        sendJson(res, 200, {
          ok: true,
          duplicate: true,
          message: 'Giao dịch đã tồn tại (đã chống trùng).',
        });
        return;
      }

      const newTx = {
        id: `tx_vm_${Date.now().toString(36)}`,
        title: parsed.title,
        amount: parsed.amount,
        type: parsed.type,
        category: parsed.category,
        date: parsed.date,
        note: 'Đồng bộ thời gian thực từ Viettel Money Webhook',
        source: 'viettel_money',
        externalRef: parsed.externalRef,
        createdAt: new Date().toISOString(),
      };

      const updated = [newTx, ...existing];
      writeStoredTransactions(updated);
      broadcastSSE('transaction_created', newTx);

      sendJson(res, 201, {
        ok: true,
        duplicate: false,
        transaction: newTx,
      });
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Viettel Money Webhook + SSE Server listening on http://0.0.0.0:${PORT}`);
});
