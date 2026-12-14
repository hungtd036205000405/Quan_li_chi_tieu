# Kiến trúc Module Đồng bộ Viettel Money (React + NestJS + PostgreSQL)

## 1. Luồng dữ liệu an toàn
1. **iPhone 13 (Viettel Money)**: Người dùng xuất lịch sử giao dịch (CSV/Excel/text) theo phương thức chính thức của ứng dụng (không tự động đăng nhập hay đọc dữ liệu nội bộ).
2. **React Frontend (`Student Finance`)**: Parse nhanh để xem trước, kiểm tra trùng lặp và phân loại tự động bằng [`viettelMoneyParser.ts`](../src/lib/viettelMoneyParser.ts) hoặc gửi lên API NestJS.
3. **NestJS Backend + PostgreSQL**: Chuẩn hóa, phân loại, chống trùng lặp ở mức Database (`UNIQUE(user_id, external_ref)`), và trả về dữ liệu cho Dashboard.

## 2. Thiết kế bảng PostgreSQL
```sql
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  type VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
  category VARCHAR(50) NOT NULL,
  tx_date DATE NOT NULL,
  note TEXT,
  source VARCHAR(20) NOT NULL DEFAULT 'manual', -- 'manual' | 'viettel_money' | 'recurring'
  external_ref VARCHAR(160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, external_ref)
);

CREATE INDEX idx_transactions_user_date ON transactions (user_id, tx_date DESC);
```

## 3. API Endpoints (NestJS)
- `POST /api/viettel-money/import`: Nhận danh sách giao dịch từ CSV/Excel, chạy rule phân loại (`Bố mẹ gửi`, `Gia sư`, `Ăn uống`, `Tiền điện`, `Xăng xe`, `Mua sắm`, ...), thực hiện `INSERT ... ON CONFLICT (user_id, external_ref) DO NOTHING` để chống trùng tuyệt đối.
- `GET /api/reports/monthly?month=YYYY-MM`: Trả về tổng thu, tổng chi, còn lại, tổng tiền từ `Bố mẹ gửi` & `Gia sư`, và trạng thái cảnh báo vượt ngưỡng `2.800.000đ/tháng`.
