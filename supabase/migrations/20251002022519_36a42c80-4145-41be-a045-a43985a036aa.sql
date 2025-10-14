-- Create table for 2-week rolling daily reads
CREATE TABLE public.rolling_daily_reads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pool_id UUID NOT NULL,
  user_id UUID NOT NULL,
  week_number INTEGER NOT NULL CHECK (week_number IN (1, 2)),
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
  chlorine NUMERIC,
  ph NUMERIC,
  temperature NUMERIC,
  flow NUMERIC,
  effluent NUMERIC,
  influent NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(pool_id, week_number, day_of_week)
);

-- Create table for 2-week rolling weekly reads
CREATE TABLE public.rolling_weekly_reads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  pool_id UUID NOT NULL,
  user_id UUID NOT NULL,
  week_number INTEGER NOT NULL CHECK (week_number IN (1, 2)),
  tds NUMERIC,
  alkalinity NUMERIC,
  calcium_hardness NUMERIC,
  saturation_index NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(pool_id, week_number)
);

-- Enable RLS
ALTER TABLE public.rolling_daily_reads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rolling_weekly_reads ENABLE ROW LEVEL SECURITY;

-- RLS policies for rolling_daily_reads
CREATE POLICY "Users can view their own rolling daily reads"
ON public.rolling_daily_reads
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own rolling daily reads"
ON public.rolling_daily_reads
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own rolling daily reads"
ON public.rolling_daily_reads
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own rolling daily reads"
ON public.rolling_daily_reads
FOR DELETE
USING (auth.uid() = user_id);

-- RLS policies for rolling_weekly_reads
CREATE POLICY "Users can view their own rolling weekly reads"
ON public.rolling_weekly_reads
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own rolling weekly reads"
ON public.rolling_weekly_reads
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own rolling weekly reads"
ON public.rolling_weekly_reads
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own rolling weekly reads"
ON public.rolling_weekly_reads
FOR DELETE
USING (auth.uid() = user_id);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_rolling_reads_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_rolling_daily_reads_updated_at
BEFORE UPDATE ON public.rolling_daily_reads
FOR EACH ROW
EXECUTE FUNCTION public.update_rolling_reads_updated_at();

CREATE TRIGGER update_rolling_weekly_reads_updated_at
BEFORE UPDATE ON public.rolling_weekly_reads
FOR EACH ROW
EXECUTE FUNCTION public.update_rolling_reads_updated_at();