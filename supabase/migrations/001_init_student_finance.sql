-- Student Finance: Supabase PostgreSQL Schema (24/7 Cloud DB + Realtime + Anti-Duplicate)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Full app state (settings, budgets, savings goals, recurring incomes)
CREATE TABLE IF NOT EXISTS public.student_finance_states (
  user_id TEXT PRIMARY KEY DEFAULT 'default_student',
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Normalized transactions table for 24/7 Webhook + Supabase Realtime
CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT PRIMARY KEY DEFAULT ('tx_' || substr(gen_random_uuid()::text, 1, 8)),
  user_id TEXT NOT NULL DEFAULT 'default_student',
  title TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  category TEXT NOT NULL,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT,
  source TEXT NOT NULL DEFAULT 'manual', -- 'manual' | 'viettel_money' | 'recurring'
  external_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, external_ref)
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_date
  ON public.transactions (user_id, date DESC);

-- Enable Realtime on transactions so React receives instant push updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;

-- Row Level Security (enable & configure policies for your auth or single-user token)
ALTER TABLE public.student_finance_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Personal single-student policy (works out-of-the-box with Publishable Key & iPhone Webhook)
-- If you later add multi-user Supabase Auth, replace these with auth.uid()::text = user_id
CREATE POLICY "Allow student state access for default_student"
  ON public.student_finance_states
  FOR ALL
  USING (user_id = 'default_student')
  WITH CHECK (user_id = 'default_student');

CREATE POLICY "Allow transactions access for default_student"
  ON public.transactions
  FOR ALL
  USING (user_id = 'default_student')
  WITH CHECK (user_id = 'default_student');
