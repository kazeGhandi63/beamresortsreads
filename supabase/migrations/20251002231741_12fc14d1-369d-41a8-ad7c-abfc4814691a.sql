-- Update Grand Floridian Resort name to AM
UPDATE resorts 
SET name = 'Grand Floridian Resort AM' 
WHERE name = 'Grand Floridian Resort';

-- Create Grand Floridian Resort PM
INSERT INTO resorts (name) 
VALUES ('Grand Floridian Resort PM');

-- Add the new pools for PM resort
INSERT INTO pools (name, pool_type, resort_id)
SELECT 'Court Yard Pool', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM'
UNION ALL
SELECT 'Court Yard Spa', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM'
UNION ALL
SELECT 'Court Yard Fountain', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM'
UNION ALL
SELECT 'Beach Pool', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM'
UNION ALL
SELECT 'APA', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM'
UNION ALL
SELECT 'Founder''s Fountain', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM'
UNION ALL
SELECT 'Men Spa', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM'
UNION ALL
SELECT 'Women Spa', 'standard', id FROM resorts WHERE name = 'Grand Floridian Resort PM';

-- Add maintenance checkbox columns to daily_reads
ALTER TABLE daily_reads 
ADD COLUMN IF NOT EXISTS scrubbed boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS vacuumed boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS drain_fill boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS tiles boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS bromine numeric;

-- Add the same columns to rolling_daily_reads for consistency
ALTER TABLE rolling_daily_reads 
ADD COLUMN IF NOT EXISTS scrubbed boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS vacuumed boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS drain_fill boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS tiles boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS bromine numeric;