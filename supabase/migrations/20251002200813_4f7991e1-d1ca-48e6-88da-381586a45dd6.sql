-- Add work_order column to daily_reads table
ALTER TABLE public.daily_reads 
ADD COLUMN work_order_temp text,
ADD COLUMN work_order_flow text;