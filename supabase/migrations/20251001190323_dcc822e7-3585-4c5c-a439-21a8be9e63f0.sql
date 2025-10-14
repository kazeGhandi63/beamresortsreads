-- Step 1: Drop overly permissive SELECT policies
DROP POLICY IF EXISTS "Users can view all daily reads" ON daily_reads;
DROP POLICY IF EXISTS "Users can view all weekly reads" ON weekly_reads;

-- Step 2: Create restrictive SELECT policies (users can only see their own data)
CREATE POLICY "Users can view only their own daily reads" 
ON daily_reads FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can view only their own weekly reads" 
ON weekly_reads FOR SELECT 
USING (auth.uid() = user_id);

-- Step 3: Make user_id columns NOT NULL for better security enforcement
ALTER TABLE daily_reads 
ALTER COLUMN user_id SET NOT NULL;

ALTER TABLE weekly_reads 
ALTER COLUMN user_id SET NOT NULL;