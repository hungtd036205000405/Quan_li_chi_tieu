# Hướng dẫn đưa Student Finance lên Cloud 24/7 (Supabase + Vercel)

Để web app và đồng bộ SMS hoạt động **24/7 kể cả khi tắt máy tính** và dùng được **ngoài đường bằng 4G/5G**:

## Bước 1: Tạo Database & Webhook trên Supabase (Miễn phí)
1. Truy cập https://supabase.com → tạo Project mới (ví dụ `student-finance`).
2. Vào **SQL Editor** → dán toàn bộ nội dung file [001_init_student_finance.sql](../supabase/migrations/001_init_student_finance.sql) và bấm **Run**.
3. Deploy Edge Function Webhook 24/7 ([index.ts](../supabase/functions/viettel-money-webhook/index.ts)):
   ```bash
   npx supabase login
   npx supabase link --project-ref <PROJECT_REF>
   npx supabase functions deploy viettel-money-webhook --no-verify-jwt
   ```
   Sau khi deploy xong, bạn sẽ có URL vĩnh viễn:
   `https://<PROJECT_REF>.supabase.co/functions/v1/viettel-money-webhook`

## Bước 2: Đưa Web App lên Vercel (Miễn phí, có HTTPS)
1. Đẩy thư mục dự án lên GitHub.
2. Truy cập https://vercel.com → **Add New Project** → chọn repo vừa tạo.
3. Trong phần **Environment Variables**, thêm 2 biến lấy từ **Supabase → Project Settings → API**:
   - `VITE_SUPABASE_URL` = `https://<PROJECT_REF>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = `<anon_public_key>`
4. Bấm **Deploy** → bạn sẽ nhận được link web cố định `https://ten-app-cua-ban.vercel.app` để mở trên iPhone 13 ở bất cứ đâu (4G/5G/Wi-Fi).

## Bước 3: Cập nhật URL trên iPhone 13 Shortcuts
Trong Phím tắt (Automation) trên iPhone, đổi URL từ `http://192.168.1.16:3001/...` sang:
`https://<PROJECT_REF>.supabase.co/functions/v1/viettel-money-webhook`
Kể từ đó, dù bạn tắt máy tính và đi ra ngoài dùng 4G, mọi SMS biến động số dư vẫn tự động lưu vào Supabase và đẩy Realtime về web app.
