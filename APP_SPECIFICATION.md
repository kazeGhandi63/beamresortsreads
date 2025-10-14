# Pool Maintenance Tracking System - Complete Application Specification

## Overview
Build a comprehensive pool and water quality management system for resort properties and bungalows. The system tracks daily and weekly water readings, maintenance tasks, chemical treatments, and provides analytics through a 4-week rolling schedule system.

## Tech Stack
- React with TypeScript
- Vite
- Tailwind CSS with shadcn/ui components
- Supabase (via Lovable Cloud) for backend
- React Router for navigation
- Recharts for analytics visualization
- date-fns for date handling

## Authentication & User Management

### Requirements
- Email/password authentication with auto-confirm enabled
- User profiles with custom fields:
  - `pool_attendant` (text): Name of the pool attendant
  - `attendant_id` (text): Unique identifier for the attendant
- All data must be user-specific with RLS policies
- Database function to auto-create profiles on signup

### Database Function
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, pool_attendant, attendant_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'pool_attendant', 'Pool Attendant'),
    COALESCE(NEW.raw_user_meta_data->>'attendant_id', '')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public';
```

## Database Schema

### 1. Resorts Table
```sql
CREATE TABLE public.resorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Anyone can view resorts (public read access)
```

### 2. Pools Table
```sql
CREATE TABLE public.pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resort_id UUID REFERENCES resorts(id),
  name TEXT NOT NULL,
  pool_type TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Anyone can view pools (public read access)
```

### 3. Profiles Table
```sql
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY,
  pool_attendant TEXT NOT NULL,
  attendant_id TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Users can view/update their own profile only
```

### 4. Bungalows Table
```sql
CREATE TABLE public.bungalows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  location TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Users can CRUD their own bungalows only
```

### 5. Daily Reads Table
```sql
CREATE TABLE public.daily_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID,
  user_id UUID NOT NULL,
  read_date DATE DEFAULT CURRENT_DATE,
  chlorine NUMERIC,
  ph NUMERIC,
  bromine NUMERIC,
  temperature NUMERIC,
  flow NUMERIC,
  influent NUMERIC,
  effluent NUMERIC,
  scrubbed BOOLEAN DEFAULT false,
  vacuumed BOOLEAN DEFAULT false,
  drain_fill BOOLEAN DEFAULT false,
  tiles BOOLEAN DEFAULT false,
  decoin BOOLEAN DEFAULT false,
  backwash BOOLEAN DEFAULT false,
  work_order_1 TEXT,
  work_order_2 TEXT,
  work_order_3 TEXT,
  work_order_4 TEXT,
  work_order_temp TEXT,
  work_order_flow TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Users can CRUD their own reads only
```

### 6. Weekly Reads Table
```sql
CREATE TABLE public.weekly_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID,
  user_id UUID NOT NULL,
  read_date DATE DEFAULT CURRENT_DATE,
  tds NUMERIC,
  alkalinity NUMERIC,
  calcium_hardness NUMERIC,
  saturation_index NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Users can CRUD their own reads only
```

### 7. Rolling Daily Reads Table (4-Week System)
```sql
CREATE TABLE public.rolling_daily_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID NOT NULL,
  user_id UUID NOT NULL,
  week_number INTEGER NOT NULL, -- 1-4 for 4-week rolling system
  day_of_week INTEGER NOT NULL, -- 0-6 (Sunday-Saturday)
  chlorine NUMERIC,
  ph NUMERIC,
  bromine NUMERIC,
  temperature NUMERIC,
  flow NUMERIC,
  influent NUMERIC,
  effluent NUMERIC,
  scrubbed BOOLEAN DEFAULT false,
  vacuumed BOOLEAN DEFAULT false,
  drain_fill BOOLEAN DEFAULT false,
  tiles BOOLEAN DEFAULT false,
  decoin BOOLEAN DEFAULT false,
  backwash BOOLEAN DEFAULT false,
  work_order_1 TEXT,
  work_order_2 TEXT,
  work_order_3 TEXT,
  work_order_4 TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Users can CRUD their own reads only
-- Add trigger for updated_at
```

### 8. Rolling Weekly Reads Table (4-Week System)
```sql
CREATE TABLE public.rolling_weekly_reads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id UUID NOT NULL,
  user_id UUID NOT NULL,
  week_number INTEGER NOT NULL, -- 1-4 for 4-week rolling system
  tds NUMERIC,
  alkalinity NUMERIC,
  calcium_hardness NUMERIC,
  saturation_index NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Users can CRUD their own reads only
-- Add trigger for updated_at
```

### 9. Treatments Table
```sql
CREATE TABLE public.treatments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bungalow_id UUID NOT NULL,
  user_id UUID NOT NULL,
  treatment_date DATE DEFAULT CURRENT_DATE,
  alkalinity_reading NUMERIC,
  calcium_reading NUMERIC,
  alkalinity_treatment_cups NUMERIC,
  calcium_treatment_cups NUMERIC,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- RLS: Users can CRUD their own treatments only
```

## Resort & Pool Configuration

### Grand Floridian Resort AM
Pools in order:
1. Court Yard Pool (standard)
2. Court Yard Spa (standard)
3. Beach Pool (standard)
4. APA (standard)
5. Men Spa (standard)
6. Women Spa (standard)

Fields: All standard fields + 4 W.O.# boxes

### Grand Floridian Resort PM
Pools in order:
1. Court Yard Pool (standard)
2. Court Yard Spa (standard)
3. **Court Yard Fountain** (special):
   - Fields: Bromine, pH only
   - Checkboxes: Scrubbed, Vacuumed, Drain/Fill
   - 4 W.O.# boxes
4. Beach Pool (standard)
5. APA (standard)
6. **Founder's Fountain** (special):
   - Fields: Chlorine, pH only
   - Checkboxes: Scrubbed, Vacuumed, Drain/Fill
   - 4 W.O.# boxes
7. **Pinguin's Fountain** (special):
   - Fields: Bromine, pH only
   - Checkboxes: Scrubbed, Backwash/Drain, Decoin
   - 4 W.O.# boxes
8. Men Spa (special):
   - Standard fields + Checkboxes: Drain/Fill, Tiles
   - 4 W.O.# boxes
9. Women Spa (special):
   - Standard fields + Checkboxes: Drain/Fill, Tiles
   - 4 W.O.# boxes

### Other Resorts
- All other resorts have standard pools with standard fields
- All include 4 W.O.# boxes EXCEPT Polynesian Bungalows

### Standard Pool Fields
- Chlorine (numeric input)
- pH (numeric input)
- Temperature (numeric input)
- Flow (numeric input)
- Influent (numeric input)
- Effluent (numeric input)

### Weekly Read Fields (Sunday only)
- TDS (numeric input)
- Alkalinity (numeric input)
- Calcium Hardness (numeric input)
- Saturation Index (numeric input)

## Application Pages & Features

### 1. Authentication Page (/auth)
- Login/Signup forms
- Email and password fields
- Auto-confirm email signups enabled
- Redirect to dashboard after login

### 2. Dashboard (/dashboard)
- Welcome message with user's pool attendant name
- Navigation cards to:
  - Daily/Weekly Reads
  - Bungalows
  - Weekly Schedule
  - View Reports
  - Treatment Dashboard
  - Water Balanced
- Logout button

### 3. Resort Reads Page (/resorts)
- Tabs: "Daily Reads" and "Weekly Reads"
- Daily Reads tab:
  - Date selector (defaults to today)
  - List all resorts with their pools
  - Input fields for each pool based on configuration
  - Special handling for fountain pools (limited fields)
  - 4 W.O.# boxes for all resorts except Polynesian Bungalows
  - Maintenance checkboxes based on pool type
  - Save button to upsert daily_reads
- Weekly Reads tab (Sundays only):
  - Same layout but with weekly read fields
  - Save button to upsert weekly_reads
- Custom pool sorting for Grand Floridian resorts

### 4. Pool Reads Page (/pools)
- Similar to Resort Reads but organized by individual pools
- User can select specific pools to enter readings

### 5. Bungalow Reads Page (/bungalows)
- Manage bungalows (add/edit/delete)
- Enter readings for bungalows
- Different field set than resort pools

### 6. Weekly Schedule Page (/weekly-schedule)
- **4-week rolling system** (weeks 1-4)
- Display calendar grid for each resort
- Shows 7 days (Sunday-Saturday)
- Click on any day to view historical reads
- Reads stored in rolling_daily_reads and rolling_weekly_reads tables
- Week calculation: `(diffWeeks % 4) + 1`
- Dialog showing pool readings for selected day
- Sunday shows both daily and weekly reads
- Note: Data copied from Reports → "Copy to Weekly Schedule"

### 7. Reports Page (/reports)
- View all historical daily and weekly reads
- Filter by date range
- "Copy to Weekly Schedule" button:
  - Takes daily_reads and weekly_reads
  - Copies to rolling_daily_reads and rolling_weekly_reads
  - Uses current week number (1-4) and day of week (0-6)
  - Upserts data (updates if exists, inserts if new)

### 8. Water Balanced Page (/water-balanced)
- View and manage bungalow treatments
- Shows alkalinity and calcium readings
- Calculate and display treatment amounts
- Links to bungalows for daily/weekly reads

### 9. Treatment Dashboard Page (/treatment-dashboard)
- Analytics and insights for water treatments
- Key metrics cards:
  - Total treatments
  - Balanced units count
  - Units needing treatment
  - Average alkalinity
  - Average calcium
- Charts:
  - Chemical usage (Bar chart - bicarb and calcium)
  - Water balance status (Pie chart)
  - Water chemistry trends (Line chart)
  - Chemical treatment trends (Bar chart)
- Recommendations based on readings
- Uses recharts for visualization

### 10. Not Found Page (/*)
- 404 page for invalid routes

## Key Implementation Details

### 4-Week Rolling System Logic
```typescript
// Calculate current week (1-4)
const getCurrentWeek = (): number => {
  const now = new Date();
  const epochDate = new Date(1970, 0, 4); // First Sunday of epoch
  const diffTime = now.getTime() - epochDate.getTime();
  const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
  return (diffWeeks % 4) + 1;
};

// When copying to rolling schedule:
// - week_number = getCurrentWeek()
// - day_of_week = readDate.getDay() (0-6)
// - Upsert based on pool_id, week_number, day_of_week, user_id
```

### Pool Sorting Logic
```typescript
// Grand Floridian Resort AM order
const amOrder = ["Court Yard Pool", "Court Yard Spa", "Beach Pool", "APA", "Men Spa", "Women Spa"];

// Grand Floridian Resort PM order
const pmOrder = [
  "Court Yard Pool", "Court Yard Spa", "Court Yard Fountain",
  "Beach Pool", "APA", "Founder's Fountain", "Pinguin's Fountain",
  "Men Spa", "Women Spa"
];
```

### Conditional Field Rendering
- Court Yard Fountain: Only Bromine, pH
- Founder's Fountain: Only Chlorine, pH
- Pinguin's Fountain: Only Bromine, pH
- All other pools: Full standard fields
- Checkboxes shown based on pool name and resort

### Work Order Fields
- Display 4 W.O.# input boxes on all resort cards
- Exception: Do NOT display on Polynesian Bungalows
- Store in work_order_1, work_order_2, work_order_3, work_order_4

## UI/UX Requirements

### Design System
- Use Tailwind semantic tokens from index.css
- No direct color classes (no text-white, bg-white, etc.)
- All colors must be HSL format in design system
- Responsive design for mobile and desktop
- shadcn/ui components throughout

### Navigation
- Back buttons on all pages (navigate to previous page)
- Clear page titles with icons
- Consistent layout and spacing
- Toast notifications for user feedback

### Forms
- Clear labels for all inputs
- Numeric inputs with step="0.1" for precision
- Checkboxes for maintenance tasks
- Date pickers for date selection
- Save/Submit buttons with loading states

### Data Display
- Cards for organizing content
- Tables for list views
- Dialogs/modals for detailed views
- Charts for analytics (recharts)
- Loading states and empty states

## Security & Data Access

### Row Level Security (RLS)
- **Resorts**: Public read access (anyone can view)
- **Pools**: Public read access (anyone can view)
- **Profiles**: Users can view/update their own profile only
- **Bungalows**: Users can CRUD their own bungalows only
- **Daily Reads**: Users can CRUD their own reads only
- **Weekly Reads**: Users can CRUD their own reads only
- **Rolling Daily Reads**: Users can CRUD their own reads only
- **Rolling Weekly Reads**: Users can CRUD their own reads only
- **Treatments**: Users can CRUD their own treatments only

### Important Security Notes
- All user-specific tables filter by `user_id = auth.uid()`
- No cross-user data access
- Resorts and pools are shared reference data

## Additional Features

### Auto-calculations
- Saturation index calculations (if applicable)
- Treatment amount calculations based on readings
- Week number calculations for rolling system

### Data Validation
- Numeric ranges for readings
- Required fields based on pool type
- Date validations

### User Experience
- Auto-save on navigation
- Confirmation dialogs for deletions
- Success/error toast messages
- Keyboard navigation support

## Routing Configuration
```typescript
// App.tsx routes
<Route path="/" element={<Index />} />
<Route path="/auth" element={<Auth />} />
<Route path="/dashboard" element={<Dashboard />} />
<Route path="/resorts" element={<ResortReads />} />
<Route path="/pools" element={<PoolReads />} />
<Route path="/bungalows" element={<BungalowReads />} />
<Route path="/weekly-schedule" element={<WeeklySchedule />} />
<Route path="/reports" element={<Reports />} />
<Route path="/water-balanced" element={<WaterBalanced />} />
<Route path="/treatment-dashboard" element={<TreatmentDashboard />} />
<Route path="*" element={<NotFound />} />
```

## Implementation Notes

### Critical Points
1. **4-week rolling system** not 2-week - this is crucial
2. Special pool configurations must be exact (field visibility)
3. W.O.# boxes on all resorts except Polynesian Bungalows
4. Week calculation uses modulo 4
5. Sunday (day_of_week = 0) shows weekly reads
6. Maintenance checkboxes vary by pool and resort
7. All data is user-scoped via RLS

### Common Pitfalls to Avoid
- Don't hardcode colors - use design system tokens
- Don't forget RLS policies on new tables
- Don't mix 2-week and 4-week systems
- Don't forget to handle null values in readings
- Don't skip auto-confirm email in auth config

### Testing Checklist
- [ ] User can sign up and login
- [ ] Profile is auto-created on signup
- [ ] Daily reads save correctly for all pool types
- [ ] Weekly reads save on Sundays
- [ ] 4-week rolling system calculates correct week
- [ ] Reports copy data to rolling tables correctly
- [ ] Special pools show correct fields
- [ ] W.O.# boxes appear on correct resorts
- [ ] Checkboxes work for maintenance tasks
- [ ] Treatment dashboard shows analytics
- [ ] All RLS policies enforce user isolation

## Future Enhancements (Optional)
- Export reports to PDF/Excel
- Bulk import of readings
- Email notifications for out-of-range readings
- Mobile app version
- Multi-property management
- Chemical inventory tracking
- Automated treatment recommendations
- Integration with IoT sensors
