import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format, getDay } from "date-fns";
import { cn } from "@/lib/utils";

type Pool = {
  id: string;
  name: string;
  pool_type: string;
};

type Resort = {
  name: string;
};

type PoolReads = {
  chlorine: string;
  ph: string;
  temperature: string;
  flow: string;
  influent: string;
  effluent: string;
  bromine: string;
  scrubbed: boolean;
  vacuumed: boolean;
  drain_fill: boolean;
  tiles: boolean;
  backwash: boolean;
  decoin: boolean;
  work_order_1: string;
  work_order_2: string;
  work_order_3: string;
  work_order_4: string;
};

type WeeklyReads = {
  tds: string;
  alkalinity: string;
  calciumHardness: string;
  lsi: number | null;
};

const ResortReads = () => {
  const { resortId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [resort, setResort] = useState<Resort | null>(null);
  const [pools, setPools] = useState<Pool[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [reads, setReads] = useState<Record<string, PoolReads>>({});
  const [weeklyReads, setWeeklyReads] = useState<Record<string, WeeklyReads>>({});
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [readDate, setReadDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));

  useEffect(() => {
    checkAuth();
  }, [resortId]);

  // Auto-save to localStorage
  useEffect(() => {
    if (userId && resortId && Object.keys(reads).length > 0) {
      localStorage.setItem(`resort-reads-autosave-${resortId}-${userId}`, JSON.stringify(reads));
    }
  }, [reads, userId, resortId]);

  useEffect(() => {
    if (userId && resortId && Object.keys(weeklyReads).length > 0) {
      localStorage.setItem(`resort-weekly-reads-autosave-${resortId}-${userId}`, JSON.stringify(weeklyReads));
    }
  }, [weeklyReads, userId, resortId]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    setUserId(session.user.id);
    fetchResortAndPools();
  };


  const fetchResortAndPools = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const currentUserId = session?.user.id;
    
    const { data: resortData, error: resortError } = await supabase
      .from("resorts")
      .select("*")
      .eq("id", resortId)
      .single();

    if (resortError) {
      toast({ title: "Error", description: resortError.message, variant: "destructive" });
      return;
    }

    setResort(resortData);

    const { data: poolsData, error: poolsError } = await supabase
      .from("pools")
      .select("*")
      .eq("resort_id", resortId)
      .order("name");

    if (poolsError) {
      toast({ title: "Error", description: poolsError.message, variant: "destructive" });
    } else {
      // Custom sort for Grand Floridian AM
      let sortedPools = poolsData || [];
      if (resortData.name === "Grand Floridian Resort AM") {
        const order = ["Court Yard Pool", "Court Yard Spa", "Beach Pool", "APA", "Men Spa", "Women Spa"];
        sortedPools = sortedPools.sort((a, b) => {
          const indexA = order.indexOf(a.name);
          const indexB = order.indexOf(b.name);
          if (indexA === -1 && indexB === -1) return 0;
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;
          return indexA - indexB;
        });
      }
      // Custom sort for Grand Floridian PM
      if (resortData.name === "Grand Floridian Resort PM") {
        const order = ["Court Yard Pool", "Court Yard Spa", "Court Yard Fountain", "Beach Pool", "APA", "Founder's Fountain", "Pinguin's Fountain", "Men Spa", "Women Spa"];
        sortedPools = sortedPools.sort((a, b) => {
          const indexA = order.indexOf(a.name);
          const indexB = order.indexOf(b.name);
          if (indexA === -1 && indexB === -1) return 0;
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;
          return indexA - indexB;
        });
      }
      // Custom sort for Contemporary Resort - IWF at bottom
      if (resortData.name === "Contemporary Resort") {
        const order = ["CT Main Pool", "Leisure Pool", "Pool Spa", "Slide Spa", "IWF"];
        sortedPools = sortedPools.sort((a, b) => {
          const indexA = order.indexOf(a.name);
          const indexB = order.indexOf(b.name);
          if (indexA === -1 && indexB === -1) return 0;
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;
          return indexA - indexB;
        });
      }
      // Custom sort for Polynesian Resort - Tiki APA right after Lava Spa
      if (resortData.name === "Polynesian Resort") {
        const order = ["Lava Pool", "Lava Spa", "Tiki APA", "Oasis Pool", "Oasis Spa"];
        sortedPools = sortedPools.sort((a, b) => {
          const indexA = order.indexOf(a.name);
          const indexB = order.indexOf(b.name);
          if (indexA === -1 && indexB === -1) return 0;
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;
          return indexA - indexB;
        });
      }
      
      setPools(sortedPools);
      const initialReads: Record<string, PoolReads> = {};
      const initialWeeklyReads: Record<string, WeeklyReads> = {};
      sortedPools.forEach((pool) => {
        initialReads[pool.id] = {
          chlorine: "",
          ph: "",
          temperature: "",
          flow: "",
          influent: "",
          effluent: "",
          bromine: "",
          scrubbed: false,
          vacuumed: false,
          drain_fill: false,
          tiles: false,
          backwash: false,
          decoin: false,
          work_order_1: "",
          work_order_2: "",
          work_order_3: "",
          work_order_4: "",
        };
        initialWeeklyReads[pool.id] = {
          tds: "",
          alkalinity: "",
          calciumHardness: "",
          lsi: null,
        };
      });
      
      // Load from localStorage if available
      if (currentUserId) {
        const savedReads = localStorage.getItem(`resort-reads-autosave-${resortId}-${currentUserId}`);
        const savedWeeklyReads = localStorage.getItem(`resort-weekly-reads-autosave-${resortId}-${currentUserId}`);
        
        setReads(savedReads ? JSON.parse(savedReads) : initialReads);
        setWeeklyReads(savedWeeklyReads ? JSON.parse(savedWeeklyReads) : initialWeeklyReads);
        
        if (savedReads || savedWeeklyReads) {
          toast({ title: "Auto-saved data restored", description: "Your previous readings have been restored." });
        }
      } else {
        setReads(initialReads);
        setWeeklyReads(initialWeeklyReads);
      }
    }
  };

  const handleInputChange = (poolId: string, field: keyof PoolReads, value: string | boolean) => {
    setReads((prev) => ({
      ...prev,
      [poolId]: { ...prev[poolId], [field]: value },
    }));
  };

  const handleWeeklyInputChange = (poolId: string, field: keyof WeeklyReads, value: string) => {
    setWeeklyReads((prev) => {
      const updated = {
        ...prev,
        [poolId]: { ...prev[poolId], [field]: value },
      };
      
      // Calculate LSI when relevant fields change (Florida-compliant formula)
      const poolData = updated[poolId];
      const dailyData = reads[poolId];
      if (poolData.tds && poolData.alkalinity && poolData.calciumHardness && dailyData?.ph && dailyData?.temperature) {
        const phValue = parseFloat(dailyData.ph);
        const tempFahrenheit = parseFloat(dailyData.temperature);
        const alkValue = parseFloat(poolData.alkalinity);
        const caValue = parseFloat(poolData.calciumHardness);
        const tdsValue = parseFloat(poolData.tds);
        
        // Convert Fahrenheit to Celsius
        const tempCelsius = (tempFahrenheit - 32) * 5 / 9;
        
        // Langelier Saturation Index (LSI) formula - Florida compliant
        // LSI = pH - pHs
        // pHs = (9.3 + A + B) - (C + D)
        const A = (Math.log10(tdsValue) - 1) / 10;
        const B = -13.12 * Math.log10(tempCelsius + 273) + 34.55;
        const C = Math.log10(caValue) - 0.4;
        const D = Math.log10(alkValue);
        
        const pHs = (9.3 + A + B) - (C + D);
        const lsiValue = phValue - pHs;
        updated[poolId].lsi = Math.round(lsiValue * 100) / 100;
      }
      
      return updated;
    });
  };

  const handleSaveAll = async () => {
    if (!userId) {
      toast({ title: "Error", description: "You must be logged in to save data", variant: "destructive" });
      return;
    }

    const readsToInsert = Object.entries(reads)
      .filter(([_, values]) => values.chlorine || values.ph || values.temperature || values.flow || values.bromine)
      .map(([poolId, values]) => {
        const pool = pools.find((p) => p.id === poolId);
        return {
          pool_id: poolId,
          user_id: userId,
          read_date: readDate,
          chlorine: parseFloat(values.chlorine) || null,
          ph: parseFloat(values.ph) || null,
          temperature: parseFloat(values.temperature) || null,
          flow: parseFloat(values.flow) || null,
          bromine: parseFloat(values.bromine) || null,
          scrubbed: values.scrubbed || false,
          vacuumed: values.vacuumed || false,
          drain_fill: values.drain_fill || false,
          tiles: values.tiles || false,
          backwash: values.backwash || false,
          decoin: values.decoin || false,
          work_order_1: values.work_order_1 || null,
          work_order_2: values.work_order_2 || null,
          work_order_3: values.work_order_3 || null,
          work_order_4: values.work_order_4 || null,
          ...(pool?.pool_type === "standard" && {
            influent: parseFloat(values.influent) || null,
            effluent: parseFloat(values.effluent) || null,
          }),
        };
      });

    if (readsToInsert.length === 0) {
      toast({ title: "No data to save", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("daily_reads").insert(readsToInsert);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      // Auto-copy to weekly schedule
      const now = new Date();
      const epochDate = new Date(1970, 0, 4);
      const diffTime = now.getTime() - epochDate.getTime();
      const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
      const currentWeek = (diffWeeks % 4) + 1;
      const [year, month, day] = readDate.split('-').map(Number);
      const localDate = new Date(year, month - 1, day);
      const dayOfWeek = getDay(localDate);

      for (const read of readsToInsert) {
        await supabase.from("rolling_daily_reads").upsert({
          pool_id: read.pool_id,
          user_id: userId,
          week_number: currentWeek,
          day_of_week: dayOfWeek,
          chlorine: read.chlorine,
          ph: read.ph,
          temperature: read.temperature,
          flow: read.flow,
          effluent: read.effluent,
          influent: read.influent,
          bromine: read.bromine,
          scrubbed: read.scrubbed,
          vacuumed: read.vacuumed,
          drain_fill: read.drain_fill,
          tiles: read.tiles,
          backwash: read.backwash,
          decoin: read.decoin,
          work_order_1: read.work_order_1,
          work_order_2: read.work_order_2,
          work_order_3: read.work_order_3,
          work_order_4: read.work_order_4,
        }, {
          onConflict: "pool_id,week_number,day_of_week"
        });
      }

      toast({ title: "Success", description: "All reads saved and copied to Weekly Schedule!" });
      // Clear localStorage and reset form
      localStorage.removeItem(`resort-reads-autosave-${resortId}-${userId}`);
      const resetReads: Record<string, PoolReads> = {};
      pools.forEach((pool) => {
        resetReads[pool.id] = {
          chlorine: "",
          ph: "",
          temperature: "",
          flow: "",
          influent: "",
          effluent: "",
          bromine: "",
          scrubbed: false,
          vacuumed: false,
          drain_fill: false,
          tiles: false,
          backwash: false,
          decoin: false,
          work_order_1: "",
          work_order_2: "",
          work_order_3: "",
          work_order_4: "",
        };
      });
      setReads(resetReads);
    }
  };

  const handleSaveWeekly = async () => {
    if (!userId) {
      toast({ title: "Error", description: "You must be logged in to save data", variant: "destructive" });
      return;
    }

    const weeklyToInsert = Object.entries(weeklyReads)
      .filter(([_, values]) => values.tds || values.alkalinity || values.calciumHardness)
      .map(([poolId, values]) => ({
        pool_id: poolId,
        user_id: userId,
        read_date: readDate,
        tds: parseFloat(values.tds) || null,
        alkalinity: parseFloat(values.alkalinity) || null,
        calcium_hardness: parseFloat(values.calciumHardness) || null,
        saturation_index: values.lsi,
      }));

    if (weeklyToInsert.length === 0) {
      toast({ title: "No data to save", variant: "destructive" });
      return;
    }

    const { error } = await supabase.from("weekly_reads").insert(weeklyToInsert);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      // Auto-copy to weekly schedule
      const now = new Date();
      const epochDate = new Date(1970, 0, 4);
      const diffTime = now.getTime() - epochDate.getTime();
      const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
      const currentWeek = (diffWeeks % 4) + 1;

      for (const read of weeklyToInsert) {
        await supabase.from("rolling_weekly_reads").upsert({
          pool_id: read.pool_id,
          user_id: userId,
          week_number: currentWeek,
          tds: read.tds,
          alkalinity: read.alkalinity,
          calcium_hardness: read.calcium_hardness,
          saturation_index: read.saturation_index,
        }, {
          onConflict: "pool_id,week_number"
        });
      }
      
      toast({ title: "Success", description: "All weekly reads saved and copied to Weekly Schedule!" });
      // Clear localStorage and reset form
      localStorage.removeItem(`resort-weekly-reads-autosave-${resortId}-${userId}`);
      const resetWeekly: Record<string, WeeklyReads> = {};
      pools.forEach((pool) => {
        resetWeekly[pool.id] = {
          tds: "",
          alkalinity: "",
          calciumHardness: "",
          lsi: null,
        };
      });
      setWeeklyReads(resetWeekly);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (!resort) return <div>Loading...</div>;

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex justify-between items-center print:hidden">
          <Button variant="outline" onClick={() => navigate("/")}>
            ← Back
          </Button>
          <div className="flex gap-2 items-center">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("w-[240px] justify-start text-left font-normal", !selectedDate && "text-muted-foreground")}>
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    if (date) {
                      setReadDate(format(date, "yyyy-MM-dd"));
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <Button variant="outline" onClick={handlePrint}>Print</Button>
          </div>
        </div>

        <Card className="print:shadow-none">
          <CardHeader>
            <CardTitle className="text-2xl">{resort.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="daily" className="w-full">
              <TabsList className="grid w-full grid-cols-2 print:hidden">
                <TabsTrigger value="daily">Daily Reads</TabsTrigger>
                <TabsTrigger value="weekly">TDS (Weekly Reads)</TabsTrigger>
              </TabsList>

              <TabsContent value="daily" className="space-y-4 print:space-y-2 mt-6">
                <div className="flex justify-end mb-4 print:hidden">
                  <Button onClick={handleSaveAll}>Save All Daily Reads</Button>
                </div>
                {pools.map((pool) => (
                  <Card key={pool.id} className="print:break-inside-avoid print:shadow-none print:mb-1">
                    <CardHeader className="py-2 print:py-1">
                      <CardTitle className="text-base print:text-sm">{pool.name}</CardTitle>
                    </CardHeader>
                     <CardContent className="py-2 print:py-1">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 print:gap-1">
                        {/* Conditional fields for Court Yard Fountain */}
                        {pool.name === "Court Yard Fountain" ? (
                          <>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-bromine`} className="text-xs print:text-[10px]">Bromine</Label>
                              <Input
                                id={`${pool.id}-bromine`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.bromine || ""}
                                onChange={(e) => handleInputChange(pool.id, "bromine", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-ph`} className="text-xs print:text-[10px]">pH</Label>
                              <Input
                                id={`${pool.id}-ph`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.ph || ""}
                                onChange={(e) => handleInputChange(pool.id, "ph", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                          </>
                        ) : pool.name === "Founder's Fountain" ? (
                          <>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-chlorine`} className="text-xs print:text-[10px]">Chlorine</Label>
                              <Input
                                id={`${pool.id}-chlorine`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.chlorine || ""}
                                onChange={(e) => handleInputChange(pool.id, "chlorine", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-ph`} className="text-xs print:text-[10px]">pH</Label>
                              <Input
                                id={`${pool.id}-ph`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.ph || ""}
                                onChange={(e) => handleInputChange(pool.id, "ph", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                          </>
                        ) : pool.name === "Pinguin's Fountain" ? (
                          <>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-bromine`} className="text-xs print:text-[10px]">Bromine</Label>
                              <Input
                                id={`${pool.id}-bromine`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.bromine || ""}
                                onChange={(e) => handleInputChange(pool.id, "bromine", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-ph`} className="text-xs print:text-[10px]">pH</Label>
                              <Input
                                id={`${pool.id}-ph`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.ph || ""}
                                onChange={(e) => handleInputChange(pool.id, "ph", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-chlorine`} className="text-xs print:text-[10px]">Chlorine</Label>
                              <Input
                                id={`${pool.id}-chlorine`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.chlorine || ""}
                                onChange={(e) => handleInputChange(pool.id, "chlorine", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-ph`} className="text-xs print:text-[10px]">pH</Label>
                              <Input
                                id={`${pool.id}-ph`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.ph || ""}
                                onChange={(e) => handleInputChange(pool.id, "ph", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-temperature`} className="text-xs print:text-[10px]">Temperature</Label>
                              <Input
                                id={`${pool.id}-temperature`}
                                type="number"
                                step="0.1"
                                value={reads[pool.id]?.temperature || ""}
                                onChange={(e) => handleInputChange(pool.id, "temperature", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`${pool.id}-flow`} className="text-xs print:text-[10px]">Flow</Label>
                              <Input
                                id={`${pool.id}-flow`}
                                type="number"
                                step="0.01"
                                value={reads[pool.id]?.flow || ""}
                                onChange={(e) => handleInputChange(pool.id, "flow", e.target.value)}
                                className="h-8 print:h-6 text-sm print:text-xs"
                              />
                            </div>
                            {pool.pool_type === "standard" && (
                              <>
                                <div className="space-y-1">
                                  <Label htmlFor={`${pool.id}-influent`} className="text-xs print:text-[10px]">Influent</Label>
                                  <Input
                                    id={`${pool.id}-influent`}
                                    type="number"
                                    step="0.01"
                                    value={reads[pool.id]?.influent || ""}
                                    onChange={(e) => handleInputChange(pool.id, "influent", e.target.value)}
                                    className="h-8 print:h-6 text-sm print:text-xs"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor={`${pool.id}-effluent`} className="text-xs print:text-[10px]">Effluent</Label>
                                  <Input
                                    id={`${pool.id}-effluent`}
                                    type="number"
                                    step="0.01"
                                    value={reads[pool.id]?.effluent || ""}
                                    onChange={(e) => handleInputChange(pool.id, "effluent", e.target.value)}
                                    className="h-8 print:h-6 text-sm print:text-xs"
                                  />
                                </div>
                              </>
                            )}
                          </>
                        )}
                      </div>
                      
                      {/* Work Order boxes for all resorts EXCEPT Polynesian Bungalows */}
                      {resort.name !== "Polynesian Bungalows" && (
                        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 print:gap-1">
                          <div className="space-y-1">
                            <Label htmlFor={`${pool.id}-wo1`} className="text-xs print:text-[10px]">W.O.# 1</Label>
                            <Input
                              id={`${pool.id}-wo1`}
                              type="text"
                              value={reads[pool.id]?.work_order_1 || ""}
                              onChange={(e) => handleInputChange(pool.id, "work_order_1", e.target.value)}
                              className="h-8 print:h-6 text-sm print:text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`${pool.id}-wo2`} className="text-xs print:text-[10px]">W.O.# 2</Label>
                            <Input
                              id={`${pool.id}-wo2`}
                              type="text"
                              value={reads[pool.id]?.work_order_2 || ""}
                              onChange={(e) => handleInputChange(pool.id, "work_order_2", e.target.value)}
                              className="h-8 print:h-6 text-sm print:text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`${pool.id}-wo3`} className="text-xs print:text-[10px]">W.O.# 3</Label>
                            <Input
                              id={`${pool.id}-wo3`}
                              type="text"
                              value={reads[pool.id]?.work_order_3 || ""}
                              onChange={(e) => handleInputChange(pool.id, "work_order_3", e.target.value)}
                              className="h-8 print:h-6 text-sm print:text-xs"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor={`${pool.id}-wo4`} className="text-xs print:text-[10px]">W.O.# 4</Label>
                            <Input
                              id={`${pool.id}-wo4`}
                              type="text"
                              value={reads[pool.id]?.work_order_4 || ""}
                              onChange={(e) => handleInputChange(pool.id, "work_order_4", e.target.value)}
                              className="h-8 print:h-6 text-sm print:text-xs"
                            />
                          </div>
                        </div>
                      )}
                      {/* Checkboxes for PM pools */}
                      {resort.name === "Grand Floridian Resort PM" && (
                        <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-2 print:gap-1">
                          {(pool.name === "Court Yard Fountain" || pool.name === "Founder's Fountain") && (
                            <>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-scrubbed`}
                                  checked={reads[pool.id]?.scrubbed || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "scrubbed", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-scrubbed`} className="text-xs cursor-pointer">Scrubbed</Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-vacuumed`}
                                  checked={reads[pool.id]?.vacuumed || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "vacuumed", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-vacuumed`} className="text-xs cursor-pointer">Vacuumed</Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-drain-fill`}
                                  checked={reads[pool.id]?.drain_fill || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "drain_fill", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-drain-fill`} className="text-xs cursor-pointer">Drain/Fill</Label>
                              </div>
                            </>
                          )}
                          {pool.name === "Pinguin's Fountain" && (
                            <>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-scrubbed`}
                                  checked={reads[pool.id]?.scrubbed || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "scrubbed", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-scrubbed`} className="text-xs cursor-pointer">Scrubbed</Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-backwash`}
                                  checked={reads[pool.id]?.backwash || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "backwash", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-backwash`} className="text-xs cursor-pointer">Backwash / Drain</Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-decoin`}
                                  checked={reads[pool.id]?.decoin || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "decoin", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-decoin`} className="text-xs cursor-pointer">Decoin</Label>
                              </div>
                            </>
                          )}
                          {(pool.name === "Men Spa" || pool.name === "Women Spa") && (
                            <>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-drain-fill`}
                                  checked={reads[pool.id]?.drain_fill || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "drain_fill", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-drain-fill`} className="text-xs cursor-pointer">Drain/Fill</Label>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Checkbox
                                  id={`${pool.id}-tiles`}
                                  checked={reads[pool.id]?.tiles || false}
                                  onCheckedChange={(checked) => handleInputChange(pool.id, "tiles", checked as boolean)}
                                />
                                <Label htmlFor={`${pool.id}-tiles`} className="text-xs cursor-pointer">Tiles</Label>
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>

              <TabsContent value="weekly" className="space-y-4 print:space-y-2 mt-6">
                <div className="flex justify-end mb-4 print:hidden">
                  <Button onClick={handleSaveWeekly}>Save All Weekly Reads</Button>
                </div>
                {pools.map((pool) => (
                  <Card key={pool.id} className="print:break-inside-avoid print:shadow-none">
                    <CardHeader className="print:py-2">
                      <CardTitle className="text-lg print:text-base">{pool.name}</CardTitle>
                    </CardHeader>
                    <CardContent className="print:py-2">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 print:gap-2">
                        <div className="space-y-1">
                          <Label htmlFor={`${pool.id}-tds`} className="text-xs">TDS</Label>
                          <Input
                            id={`${pool.id}-tds`}
                            type="number"
                            step="0.01"
                            value={weeklyReads[pool.id]?.tds || ""}
                            onChange={(e) => handleWeeklyInputChange(pool.id, "tds", e.target.value)}
                            className="h-9 print:h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`${pool.id}-alkalinity`} className="text-xs">Alkalinity</Label>
                          <Input
                            id={`${pool.id}-alkalinity`}
                            type="number"
                            step="0.01"
                            value={weeklyReads[pool.id]?.alkalinity || ""}
                            onChange={(e) => handleWeeklyInputChange(pool.id, "alkalinity", e.target.value)}
                            className="h-9 print:h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`${pool.id}-calcium`} className="text-xs">Calcium Hardness</Label>
                          <Input
                            id={`${pool.id}-calcium`}
                            type="number"
                            step="0.01"
                            value={weeklyReads[pool.id]?.calciumHardness || ""}
                            onChange={(e) => handleWeeklyInputChange(pool.id, "calciumHardness", e.target.value)}
                            className="h-9 print:h-8 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`${pool.id}-lsi`} className="text-xs">Saturation Index (LSI)</Label>
                          <Input
                            id={`${pool.id}-lsi`}
                            type="number"
                            step="0.01"
                            value={weeklyReads[pool.id]?.lsi !== null ? weeklyReads[pool.id].lsi : ""}
                            readOnly
                            placeholder="Auto-calculated"
                            className="h-9 print:h-8 text-sm bg-muted"
                          />
                          {weeklyReads[pool.id]?.lsi !== null && (
                            <p className="text-xs mt-1">
                              {weeklyReads[pool.id].lsi! < -0.5 ? (
                                <span className="text-destructive font-medium">⚠️ Corrosive - Needs Treatment</span>
                              ) : weeklyReads[pool.id].lsi! > 0.5 ? (
                                <span className="text-destructive font-medium">⚠️ Scale-Forming - Needs Treatment</span>
                              ) : (
                                <span className="text-green-600 font-medium">✓ Balanced - No Treatment Needed</span>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Disclaimer */}
        <div className="mt-6 p-4 bg-muted rounded-lg text-sm text-muted-foreground">
          <p className="font-semibold mb-2">Acceptable Levels:</p>
          <p><strong>Chlorine:</strong> Pool 1 - 10 ppm; Spas 2 - 5 ppm; APA and IWF 2-10 ppm</p>
          <p><strong>pH:</strong> 7.0 - 7.8</p>
        </div>
      </div>
    </div>
  );
};

export default ResortReads;