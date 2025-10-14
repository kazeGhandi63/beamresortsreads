-- Add DELETE policies for daily_reads
CREATE POLICY "Users can delete their own reads"
ON public.daily_reads
FOR DELETE
USING (auth.uid() = user_id);

-- Add DELETE policies for weekly_reads
CREATE POLICY "Users can delete their own weekly reads"
ON public.weekly_reads
FOR DELETE
USING (auth.uid() = user_id);