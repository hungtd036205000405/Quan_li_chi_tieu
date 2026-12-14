// Supabase Edge Function: 24/7 Viettel Money / Bank SMS Webhook
// Deploy with: supabase functions deploy viettel-money-webhook --no-verify-jwt

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function autoCategorize(description: string, type: 'income' | 'expense'): string {
  const s = description.toLowerCase();
  if (type === 'income') {
    if (/(bo me|bố mẹ|ba gui|mẹ gửi|me gui|gia dinh|gia đình|phu huynh)/.test(s)) return 'Bố mẹ gửi';
    if (/(gia su|gia sư|day them|dạy thêm|luong day|lương dạy)/.test(s)) return 'Gia sư';
    return 'Thu nhập khác';
  }
  if (/(com|cơm|bun|bún|pho|phở|banh|bánh|tra sua|trà sữa|cafe|cà phê|grabfood|shopeefood|an uong|ăn uống|circle k|winmart)/.test(s)) return 'Ăn uống';
  if (/(tien dien|tiền điện|evn|điện lực)/.test(s)) return 'Tiền điện';
  if (/(xang|xăng|petrolimex|pvoil|grab|xanh sm|gui xe|gửi xe)/.test(s)) return 'Xăng xe';
  if (/(shopee|lazada|tiki|tiktok|mua sam|mua sắm)/.test(s)) return 'Mua sắm';
  if (/(sach|sách|in an|in ấn|hoc phi|học phí|tai lieu|tài liệu)/.test(s)) return 'Học tập';
  if (/(cgv|lotte|phim|netflix|spotify|game|giai tri|giải trí)/.test(s)) return 'Giải trí';
  if (/(thuoc|thuốc|pharmacity|long chau|long châu|benh vien|bệnh viện|kham|khám)/.test(s)) return 'Y tế';
  return 'Chi phí khác';
}

function parseSmsText(rawText: string) {
  const cleaned = rawText.trim();
  if (!cleaned) return null;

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

  let type: 'income' | 'expense' = sign === '+' ? 'income' : 'expense';
  if (!sign && /(nhận|cộng|\+|bố mẹ|gia sư)/i.test(cleaned)) {
    type = 'income';
  }

  const ndMatch = cleaned.match(/\b(?:ND|Nội dung|noi dung)[:\s]+(.+)$/i);
  const title =
    (ndMatch ? ndMatch[1] : cleaned.replace(amountMatch[0], '')).trim().slice(0, 80) ||
    'Giao dịch Viettel Money';

  const category = autoCategorize(title, type);
  const external_ref = `vm_${date}_${type}_${amount}_${title.toLowerCase().replace(/\s+/g, ' ').trim()}`;

  return { title, amount, type, category, date, external_ref };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Optional shared secret check
  const expectedSecret = Deno.env.get('WEBHOOK_SECRET');
  if (expectedSecret && req.headers.get('x-webhook-secret') !== expectedSecret) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = parseSmsText(String(body?.text ?? ''));
  if (!parsed) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid SMS payload' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const userId = String(body?.user_id || 'default_student');

  const { data, error } = await supabase
    .from('transactions')
    .upsert(
      {
        user_id: userId,
        title: parsed.title,
        amount: parsed.amount,
        type: parsed.type,
        category: parsed.category,
        date: parsed.date,
        note: 'Đồng bộ 24/7 từ Viettel Money Cloud Webhook',
        source: 'viettel_money',
        external_ref: parsed.external_ref,
      },
      { onConflict: 'user_id,external_ref', ignoreDuplicates: true }
    )
    .select();

  if (error) {
    return new Response(JSON.stringify({ ok: false, error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  return new Response(JSON.stringify({ ok: true, transaction: data?.[0] ?? null }), {
    status: 201,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
