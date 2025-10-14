-- Add Pinguin's Fountain pool to Grand Floridian Resort PM
INSERT INTO public.pools (resort_id, name, pool_type)
SELECT '57753e6a-a600-4a2b-8790-53dbd80f0a41', 'Pinguin''s Fountain', 'standard'
WHERE NOT EXISTS (
  SELECT 1 FROM public.pools 
  WHERE resort_id = '57753e6a-a600-4a2b-8790-53dbd80f0a41' 
  AND name = 'Pinguin''s Fountain'
);

-- Add decoin checkbox column to daily_reads
ALTER TABLE public.daily_reads ADD COLUMN IF NOT EXISTS decoin boolean DEFAULT false;

-- Add decoin checkbox column to rolling_daily_reads
ALTER TABLE public.rolling_daily_reads ADD COLUMN IF NOT EXISTS decoin boolean DEFAULT false;

-- Add backwash column to daily_reads
ALTER TABLE public.daily_reads ADD COLUMN IF NOT EXISTS backwash boolean DEFAULT false;

-- Add backwash column to rolling_daily_reads
ALTER TABLE public.rolling_daily_reads ADD COLUMN IF NOT EXISTS backwash boolean DEFAULT false;

-- Add work order number fields to daily_reads (already has work_order_temp and work_order_flow)
ALTER TABLE public.daily_reads ADD COLUMN IF NOT EXISTS work_order_1 text;
ALTER TABLE public.daily_reads ADD COLUMN IF NOT EXISTS work_order_2 text;
ALTER TABLE public.daily_reads ADD COLUMN IF NOT EXISTS work_order_3 text;
ALTER TABLE public.daily_reads ADD COLUMN IF NOT EXISTS work_order_4 text;

-- Add work order number fields to rolling_daily_reads
ALTER TABLE public.rolling_daily_reads ADD COLUMN IF NOT EXISTS work_order_1 text;
ALTER TABLE public.rolling_daily_reads ADD COLUMN IF NOT EXISTS work_order_2 text;
ALTER TABLE public.rolling_daily_reads ADD COLUMN IF NOT EXISTS work_order_3 text;
ALTER TABLE public.rolling_daily_reads ADD COLUMN IF NOT EXISTS work_order_4 text;