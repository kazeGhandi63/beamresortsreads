import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Calendar, ArrowLeft, Droplet, Printer } from "lucide-react";

interface Resort {
  id: string;
  name: string;
  pools: Pool[];
}

interface Pool {
  id: string;
  name: string;
  pool_type: string;
}

interface DailyRead {
  pool_id: string;
  pool_name: string;
  chlorine: number | null;
  ph: number | null;
  temperature: number | null;
  flow: number | null;
  effluent: number | null;
  influent: number | null;
}

interface WeeklyRead {
  pool_id: string;
  pool_name: string;
  tds: number | null;
  alkalinity: number | null;
  calcium_hardness: number | null;
  saturation_index: number | null;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// Calculate which week (1-4) based on weeks since epoch
const getCurrentWeek = (): number => {
  const now = new Date();
  const epochDate = new Date(1970, 0, 4); // First Sunday of epoch (Jan 4, 1970)
  const diffTime = now.getTime() - epochDate.getTime();
  const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
  return (diffWeeks % 4) + 1;
};

// Get the Sunday date for a specific week number (1-4)
const getSundayForWeek = (weekNumber: number): Date => {
  const now = new Date();
  const epochDate = new Date(1970, 0, 4); // First Sunday of epoch (Jan 4, 1970)
  const diffTime = now.getTime() - epochDate.getTime();
  const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
  const currentWeekInCycle = (diffWeeks % 4) + 1;
  
  // Calculate how many weeks back/forward we need to go
  const weeksOffset = weekNumber - currentWeekInCycle;
  
  // Get the most recent Sunday
  const dayOfWeek = now.getDay();
  const mostRecentSunday = new Date(now);
  mostRecentSunday.setDate(now.getDate() - dayOfWeek);
  mostRecentSunday.setHours(0, 0, 0, 0);
  
  // Add the weeks offset
  const targetSunday = new Date(mostRecentSunday);
  targetSunday.setDate(mostRecentSunday.getDate() + (weeksOffset * 7));
  
  return targetSunday;
};

// Get the date for a specific day in a specific week
const getDateForDay = (weekNumber: number, dayIndex: number): Date => {
  const sunday = getSundayForWeek(weekNumber);
  const targetDate = new Date(sunday);
  targetDate.setDate(sunday.getDate() + dayIndex);
  return targetDate;
};

const WeeklySchedule = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [resorts, setResorts] = useState<Resort[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);
  const [selectedResort, setSelectedResort] = useState<Resort | null>(null);
  const [dailyReads, setDailyReads] = useState<DailyRead[]>([]);
  const [weeklyReads, setWeeklyReads] = useState<WeeklyRead[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const actualCurrentWeek = getCurrentWeek();

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    fetchResorts();
  };

  const fetchResorts = async () => {
    try {
      const { data: resortsData, error: resortsError } = await supabase
        .from("resorts")
        .select("id, name");

      if (resortsError) throw resortsError;

      const resortsWithPools = await Promise.all(
        (resortsData || []).map(async (resort) => {
          const { data: poolsData } = await supabase
            .from("pools")
            .select("id, name, pool_type")
            .eq("resort_id", resort.id);

          return {
            ...resort,
            pools: poolsData || [],
          };
        })
      );

      setResorts(resortsWithPools);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDayClick = async (resort: Resort, weekNumber: number, dayIndex: number) => {
    setSelectedResort(resort);
    setSelectedWeek(weekNumber);
    setSelectedDay(dayIndex);
    await fetchReadsForDay(resort, weekNumber, dayIndex);
    setIsDialogOpen(true);
  };

  const fetchReadsForDay = async (resort: Resort, weekNumber: number, dayIndex: number) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const poolIds = resort.pools.map(p => p.id);

    // Fetch daily reads
    const { data: dailyData } = await (supabase as any)
      .from("rolling_daily_reads")
      .select("*")
      .in("pool_id", poolIds)
      .eq("week_number", weekNumber)
      .eq("day_of_week", dayIndex)
      .eq("user_id", user.id);

    const dailyReadsMap = new Map(dailyData?.map((r: any) => [r.pool_id, r]) || []);
    
    const reads: DailyRead[] = resort.pools.map(pool => {
      const existingRead = dailyReadsMap.get(pool.id) as any;
      return {
        pool_id: pool.id,
        pool_name: pool.name,
        chlorine: existingRead?.chlorine || null,
        ph: existingRead?.ph || null,
        temperature: existingRead?.temperature || null,
        flow: existingRead?.flow || null,
        effluent: existingRead?.effluent || null,
        influent: existingRead?.influent || null,
      };
    }).sort((a, b) => {
      // Extract numeric part from pool names like "Bungalow 1", "Bungalow 10"
      const numA = parseInt(a.pool_name.match(/\d+/)?.[0] || '0');
      const numB = parseInt(b.pool_name.match(/\d+/)?.[0] || '0');
      return numA - numB;
    });

    setDailyReads(reads);

    // Fetch weekly reads for this day
    const { data: weeklyData } = await (supabase as any)
      .from("rolling_weekly_reads")
      .select("*")
      .in("pool_id", poolIds)
      .eq("week_number", weekNumber)
      .eq("user_id", user.id);

    const weeklyReadsMap = new Map(weeklyData?.map((r: any) => [r.pool_id, r]) || []);
    
    const wReads: WeeklyRead[] = resort.pools.map(pool => {
      const existingRead = weeklyReadsMap.get(pool.id) as any;
      return {
        pool_id: pool.id,
        pool_name: pool.name,
        tds: existingRead?.tds || null,
        alkalinity: existingRead?.alkalinity || null,
        calcium_hardness: existingRead?.calcium_hardness || null,
        saturation_index: existingRead?.saturation_index || null,
      };
    });

    setWeeklyReads(wReads);
  };


  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <div className="flex items-center gap-4 mb-6">
          <Button variant="outline" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <Calendar className="h-6 w-6" />
            <h1 className="text-3xl font-bold">Weekly Schedule</h1>
          </div>
        </div>

        <div className="mb-4 space-y-2">
          <p className="text-sm text-muted-foreground">
            Current Week: <span className="font-semibold">Week {actualCurrentWeek}</span> (4-week rolling system)
          </p>
          <p className="text-sm text-muted-foreground italic">
            Historical data copied from Daily Reads. Use Reports → "Copy to Weekly Schedule" to update.
          </p>
        </div>

        <div className="space-y-6">
          {resorts.map((resort) => (
            <Card key={resort.id}>
              <CardHeader>
                <CardTitle>{resort.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {[1, 2, 3, 4].map((weekNum) => (
                  <div key={weekNum}>
                    <div className="flex items-center gap-2 mb-3">
                      <h3 className="text-lg font-semibold">
                        Week {weekNum}
                        {weekNum === actualCurrentWeek && (
                          <span className="ml-2 text-xs font-normal text-primary">(Current)</span>
                        )}
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                      {DAYS.map((day, dayIndex) => {
                        const date = getDateForDay(weekNum, dayIndex);
                        const dayOfMonth = date.getDate();
                        
                        return (
                          <Button
                            key={dayIndex}
                            variant="outline"
                            className="h-20 flex flex-col items-center justify-center gap-1"
                            onClick={() => handleDayClick(resort, weekNum, dayIndex)}
                          >
                            <span className="font-semibold">{day} - {dayOfMonth}</span>
                            {dayIndex === 0 && <Droplet className="h-4 w-4 text-primary" />}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedResort?.name} - {selectedDay !== null ? DAYS[selectedDay] : ""} (Week {selectedWeek})
              {selectedWeek !== actualCurrentWeek && <span className="text-sm font-normal text-muted-foreground ml-2">(Historical)</span>}
            </DialogTitle>
          </DialogHeader>

          {dailyReads.length === 0 || dailyReads.every(r => !r.chlorine && !r.ph && !r.temperature && !r.flow) ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>No data available for this day.</p>
              <p className="text-sm mt-2">Use "Copy to Weekly Schedule" from Reports to add data.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <style>{`
                @media print {
                  .print-compact-card {
                    break-inside: avoid;
                    page-break-inside: avoid;
                  }
                  .print-compact-grid {
                    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
                    gap: 0.5rem !important;
                  }
                  .print-compact-header {
                    padding: 0.5rem !important;
                  }
                  .print-compact-content {
                    padding: 0.5rem !important;
                  }
                  .print-compact-text {
                    font-size: 0.75rem !important;
                  }
                  .print-compact-value {
                    font-size: 0.875rem !important;
                  }
                }
              `}</style>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 print-compact-grid">
                {dailyReads.map((read) => (
                  <Card key={read.pool_id} className="print-compact-card">
                    <CardHeader className="pb-2 print-compact-header">
                      <CardTitle className="text-base print-compact-text">{read.pool_name}</CardTitle>
                    </CardHeader>
                    <CardContent className="print-compact-content">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <Label className="text-xs text-muted-foreground print-compact-text">Chlorine</Label>
                          <p className="text-sm font-semibold print-compact-value">{read.chlorine ?? "-"}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground print-compact-text">pH</Label>
                          <p className="text-sm font-semibold print-compact-value">{read.ph ?? "-"}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground print-compact-text">Temperature</Label>
                          <p className="text-sm font-semibold print-compact-value">{read.temperature ?? "-"}</p>
                        </div>
                        <div>
                          <Label className="text-xs text-muted-foreground print-compact-text">Flow</Label>
                          <p className="text-sm font-semibold print-compact-value">{read.flow ?? "-"}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {weeklyReads.length > 0 && weeklyReads.some(r => r.tds || r.alkalinity || r.calcium_hardness || r.saturation_index) && (
                <>
                  <h3 className="text-xl font-semibold mt-6">Weekly Reads (TDS, Alkalinity, Calcium Hardness)</h3>
                  {weeklyReads.map((read) => (
                    <Card key={read.pool_id}>
                      <CardHeader>
                        <CardTitle className="text-lg">{read.pool_name}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          <div>
                            <Label className="text-muted-foreground">TDS</Label>
                            <p className="text-lg font-semibold">{read.tds ?? "-"}</p>
                          </div>
                          <div>
                            <Label className="text-muted-foreground">Alkalinity</Label>
                            <p className="text-lg font-semibold">{read.alkalinity ?? "-"}</p>
                          </div>
                          <div>
                            <Label className="text-muted-foreground">Calcium Hardness</Label>
                            <p className="text-lg font-semibold">{read.calcium_hardness ?? "-"}</p>
                          </div>
                          <div>
                            <Label className="text-muted-foreground">Saturation Index</Label>
                            <p className="text-lg font-semibold">{read.saturation_index ?? "-"}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-2" />
              Print
            </Button>
            <Button onClick={() => setIsDialogOpen(false)}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default WeeklySchedule;