-- Reset Supabase DB to real initial student profile & unlock default_student access
-- Run this once in Supabase Dashboard -> SQL Editor

DROP POLICY IF EXISTS "Allow authenticated read/write own state" ON public.student_finance_states;
DROP POLICY IF EXISTS "Allow authenticated read/write own transactions" ON public.transactions;
DROP POLICY IF EXISTS "Allow student state access for default_student" ON public.student_finance_states;
DROP POLICY IF EXISTS "Allow transactions access for default_student" ON public.transactions;

CREATE POLICY "Allow student state access for default_student"
  ON public.student_finance_states FOR ALL
  USING (user_id = 'default_student')
  WITH CHECK (user_id = 'default_student');

CREATE POLICY "Allow transactions access for default_student"
  ON public.transactions FOR ALL
  USING (user_id = 'default_student')
  WITH CHECK (user_id = 'default_student');

-- Clear old test rows so web app initializes cleanly with:
-- Bank: 800.000đ | Gold 9999 (1 chỉ): 13.500.000đ | Savings: 6.000.000đ
-- Tutor recurring (day 20): 4.300.000đ | Daily limit: 70.000đ
DELETE FROM public.transactions WHERE user_id = 'default_student';
DELETE FROM public.student_finance_states WHERE user_id = 'default_student';
