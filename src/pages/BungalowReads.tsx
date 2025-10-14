import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format, getDay } from "date-fns";
import { cn } from "@/lib/utils";

type Pool = {
  id: string;
  name: string;
};

type WeeklyReads = {
  tds: string;
  alkalinity: string;
  calciumHardness: string;
  lsi: number | null;
};

type BungalowCheckboxes = {
  acid: boolean;
  chlorine: boolean;
  scrubbed: boolean;
  vacuumed: boolean;
  drain_fill: boolean;
  tiles: boolean;
  backwash: boolean;
  decoin: boolean;
};

type BungalowReads = {
  chlorine: string;
  ph: string;
  temperature: string;
  flow: string;
  workOrderTemp: string;
  workOrderFlow: string;
};

const BungalowReads = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [bungalows, setBungalows] = useState<Pool[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const [reads, setReads] = useState<Record<string, BungalowReads>>({});
  const [weeklyReads, setWeeklyReads] = useState<Record<string, WeeklyReads>>({});
  const [checkboxes, setCheckboxes] = useState<Record<string, BungalowCheckboxes>>({});
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [readDate, setReadDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));

  useEffect(() => {
    checkAuth();
  }, []);

  // Auto-save to localStorage
  useEffect(() => {
    if (userId && Object.keys(reads).length > 0) {
      localStorage.setItem(`bungalow-reads-autosave-${userId}`, JSON.stringify(reads));
    }
  }, [reads, userId]);

  useEffect(() => {
    if (userId && Object.keys(weeklyReads).length > 0) {
      localStorage.setItem(`bungalow-weekly-reads-autosave-${userId}`, JSON.stringify(weeklyReads));
    }
  }, [weeklyReads, userId]);

  useEffect(() => {
    if (userId && Object.keys(checkboxes).length > 0) {
      localStorage.setItem(`bungalow-checkboxes-autosave-${userId}`, JSON.stringify(checkboxes));
    }
  }, [checkboxes, userId]);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    setUserId(session.user.id);
    fetchBungalows();
  };


  const fetchBungalows = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const currentUserId = session?.user.id;
    
    const { data, error } = await supabase
      .from("pools")
      .select("*, resorts!inner(name)")
      .eq("resorts.name", "Polynesian Bungalows");

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      // Sort numerically by extracting the number from the name
      const sortedData = (data || []).sort((a, b) => {
        const numA = parseInt(a.name.match(/\d+/)?.[0] || "0");
        const numB = parseInt(b.name.match(/\d+/)?.[0] || "0");
        return numA - numB;
      });
      setBungalows(sortedData);
      const initialReads: Record<string, any> = {};
      const initialWeeklyReads: Record<string, WeeklyReads> = {};
      const initialCheckboxes: Record<string, BungalowCheckboxes> = {};
      sortedData.forEach((b) => {
        initialReads[b.id] = { chlorine: "", ph: "", temperature: "", flow: "", workOrderTemp: "", workOrderFlow: "" };
        initialWeeklyReads[b.id] = {
          tds: "",
          alkalinity: "",
          calciumHardness: "",
          lsi: null,
        };
        initialCheckboxes[b.id] = { 
          acid: false, 
          chlorine: false,
          scrubbed: false,
          vacuumed: false,
          drain_fill: false,
          tiles: false,
          backwash: false,
          decoin: false
        };
      });
      
      // Load from localStorage if available
      if (currentUserId) {
        const savedReads = localStorage.getItem(`bungalow-reads-autosave-${currentUserId}`);
        const savedWeeklyReads = localStorage.getItem(`bungalow-weekly-reads-autosave-${currentUserId}`);
        const savedCheckboxes = localStorage.getItem(`bungalow-checkboxes-autosave-${currentUserId}`);
        
        setReads(savedReads ? JSON.parse(savedReads) : initialReads);
        setWeeklyReads(savedWeeklyReads ? JSON.parse(savedWeeklyReads) : initialWeeklyReads);
        setCheckboxes(savedCheckboxes ? JSON.parse(savedCheckboxes) : initialCheckboxes);
        
        if (savedReads || savedWeeklyReads) {
          toast({ title: "Auto-saved data restored", description: "Your previous readings have been restored." });
        }
      } else {
        setReads(initialReads);
        setWeeklyReads(initialWeeklyReads);
        setCheckboxes(initialCheckboxes);
      }
    }
  };

  const handleInputChange = (bungalowId: string, field: string, value: string) => {
    setReads((prev) => ({
      ...prev,
      [bungalowId]: { ...prev[bungalowId], [field]: value },
    }));
  };

  const handleWeeklyInputChange = (bungalowId: string, field: keyof WeeklyReads, value: string) => {
    setWeeklyReads((prev) => {
      const updated = {
        ...prev,
        [bungalowId]: { ...prev[bungalowId], [field]: value },
      };
      
      // Calculate LSI when relevant fields change (Florida-compliant formula)
      const poolData = updated[bungalowId];
      const dailyData = reads[bungalowId];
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
        updated[bungalowId].lsi = Math.round(lsiValue * 100) / 100;
      }
      
      return updated;
    });
  };

  const handleSave = async () => {
    if (!userId) {
      toast({ title: "Error", description: "You must be logged in to save data", variant: "destructive" });
      return;
    }

    const readsToInsert = Object.entries(reads)
      .filter(([_, values]) => values.chlorine || values.ph || values.temperature || values.flow)
      .map(([poolId, values]) => ({
        pool_id: poolId,
        user_id: userId,
        read_date: readDate,
        chlorine: parseFloat(values.chlorine) || null,
        ph: parseFloat(values.ph) || null,
        temperature: parseFloat(values.temperature) || null,
        flow: parseFloat(values.flow) || null,
        work_order_temp: values.workOrderTemp || null,
        work_order_flow: values.workOrderFlow || null,
        scrubbed: checkboxes[poolId]?.scrubbed || false,
        vacuumed: checkboxes[poolId]?.vacuumed || false,
        drain_fill: checkboxes[poolId]?.drain_fill || false,
        tiles: checkboxes[poolId]?.tiles || false,
        backwash: checkboxes[poolId]?.backwash || false,
        decoin: checkboxes[poolId]?.decoin || false,
      }));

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
      // Parse date as local date to avoid timezone issues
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
          scrubbed: read.scrubbed,
          vacuumed: read.vacuumed,
          drain_fill: read.drain_fill,
          tiles: read.tiles,
          backwash: read.backwash,
          decoin: read.decoin,
        }, {
          onConflict: "pool_id,week_number,day_of_week"
        });
      }

      toast({ title: "Success", description: "All reads saved and copied to Weekly Schedule!" });
      // Clear localStorage and reset form
      localStorage.removeItem(`bungalow-reads-autosave-${userId}`);
      const resetReads: Record<string, BungalowReads> = {};
      bungalows.forEach((b) => {
        resetReads[b.id] = { chlorine: "", ph: "", temperature: "", flow: "", workOrderTemp: "", workOrderFlow: "" };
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
      localStorage.removeItem(`bungalow-weekly-reads-autosave-${userId}`);
      const resetWeekly: Record<string, WeeklyReads> = {};
      bungalows.forEach((b) => {
        resetWeekly[b.id] = {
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

  const getChlorineFeeding = (chlorine: string) => {
    const value = parseFloat(chlorine);
    if (isNaN(value) || !chlorine) return "";
    
    if (value >= 1.0 && value <= 2.0) return "20 minutes";
    if (value >= 2.2 && value <= 3.0) return "15 minutes";
    if (value >= 3.2 && value <= 4.0) return "10 minutes";
    return "";
  };

  const getAcidFeeding = (ph: string) => {
    const value = parseFloat(ph);
    if (isNaN(value) || !ph) return "";
    
    if (value >= 7.8) return "1 minute";
    return "";
  };

  const getDrainFill = (ph: string) => {
    const value = parseFloat(ph);
    if (isNaN(value) || !ph) return "";
    
    if (value >= 6.8 && value <= 7.0) return "5 minutes";
    return "";
  };

  const handleCheckboxChange = (bungalowId: string, type: 'acid' | 'chlorine', checked: boolean) => {
    setCheckboxes((prev) => ({
      ...prev,
      [bungalowId]: { ...prev[bungalowId], [type]: checked },
    }));
  };

  const renderBungalowGroup = (start: number, end: number, title: string) => {
    const group = bungalows.slice(start - 1, end);
    return (
      <div className="print:page-break-after-always print:h-screen">
        <h2 className="text-xl font-bold mb-4 print:block hidden">{title}</h2>
        <div className="grid gap-3 print:gap-2">
          {group.map((bungalow) => (
            <Card key={bungalow.id} className="print:break-inside-avoid print:shadow-none">
              <CardHeader className="py-2 print:py-1">
                <CardTitle className="text-sm print:text-xs flex items-center gap-4">
                  {bungalow.name}
                  <div className="flex items-center gap-6 ml-4">
                    <div className="flex items-center gap-2">
                      <Checkbox 
                        id={`${bungalow.id}-acid-check`}
                        checked={checkboxes[bungalow.id]?.acid || false}
                        onCheckedChange={(checked) => handleCheckboxChange(bungalow.id, 'acid', checked as boolean)}
                      />
                      <label htmlFor={`${bungalow.id}-acid-check`} className="font-bold text-xs cursor-pointer">ACID</label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox 
                        id={`${bungalow.id}-chlorine-check`}
                        checked={checkboxes[bungalow.id]?.chlorine || false}
                        onCheckedChange={(checked) => handleCheckboxChange(bungalow.id, 'chlorine', checked as boolean)}
                      />
                      <label htmlFor={`${bungalow.id}-chlorine-check`} className="font-bold text-xs cursor-pointer">CHLORINE</label>
                    </div>
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="py-2 print:py-1">
                <div className="grid grid-cols-4 gap-2 print:gap-1">
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-chlorine`} className="text-xs">Chlorine</Label>
                    <Input
                      id={`${bungalow.id}-chlorine`}
                      type="number"
                      step="0.01"
                      value={reads[bungalow.id]?.chlorine || ""}
                      onChange={(e) => handleInputChange(bungalow.id, "chlorine", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                    />
                    {getChlorineFeeding(reads[bungalow.id]?.chlorine) && (
                      <p className="text-xs text-muted-foreground">
                        Fed Chlorine: {getChlorineFeeding(reads[bungalow.id]?.chlorine)}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-ph`} className="text-xs">pH</Label>
                    <Input
                      id={`${bungalow.id}-ph`}
                      type="number"
                      step="0.01"
                      value={reads[bungalow.id]?.ph || ""}
                      onChange={(e) => handleInputChange(bungalow.id, "ph", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                    />
                    {getAcidFeeding(reads[bungalow.id]?.ph) && (
                      <p className="text-xs text-muted-foreground">
                        Fed acid: {getAcidFeeding(reads[bungalow.id]?.ph)}
                      </p>
                    )}
                    {getDrainFill(reads[bungalow.id]?.ph) && (
                      <p className="text-xs text-muted-foreground">
                        Drain and filled for: {getDrainFill(reads[bungalow.id]?.ph)}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-temperature`} className="text-xs">Temperature</Label>
                    <Input
                      id={`${bungalow.id}-temperature`}
                      type="number"
                      step="0.1"
                      value={reads[bungalow.id]?.temperature || ""}
                      onChange={(e) => handleInputChange(bungalow.id, "temperature", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                    />
                    <p className="text-xs text-muted-foreground">W.O#</p>
                    <Input
                      id={`${bungalow.id}-workorder-temp`}
                      type="text"
                      value={reads[bungalow.id]?.workOrderTemp || ""}
                      onChange={(e) => handleInputChange(bungalow.id, "workOrderTemp", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                      placeholder="Work Order"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-flow`} className="text-xs">Flow</Label>
                    <Input
                      id={`${bungalow.id}-flow`}
                      type="number"
                      step="0.01"
                      value={reads[bungalow.id]?.flow || ""}
                      onChange={(e) => handleInputChange(bungalow.id, "flow", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                    />
                    <p className="text-xs text-muted-foreground">W.O#</p>
                    <Input
                      id={`${bungalow.id}-workorder-flow`}
                      type="text"
                      value={reads[bungalow.id]?.workOrderFlow || ""}
                      onChange={(e) => handleInputChange(bungalow.id, "workOrderFlow", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                      placeholder="Work Order"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  };

  const renderWeeklyBungalowGroup = (start: number, end: number, title: string) => {
    const group = bungalows.slice(start - 1, end);
    return (
      <div className="print:page-break-after-always print:h-screen">
        <h2 className="text-xl font-bold mb-4 print:block hidden">{title}</h2>
        <div className="grid gap-3 print:gap-2">
          {group.map((bungalow) => (
            <Card key={bungalow.id} className="print:break-inside-avoid print:shadow-none">
              <CardHeader className="py-2 print:py-1">
                <CardTitle className="text-sm print:text-xs">{bungalow.name}</CardTitle>
              </CardHeader>
              <CardContent className="py-2 print:py-1">
                <div className="grid grid-cols-4 gap-2 print:gap-1">
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-tds`} className="text-xs">TDS</Label>
                    <Input
                      id={`${bungalow.id}-tds`}
                      type="number"
                      step="0.01"
                      value={weeklyReads[bungalow.id]?.tds || ""}
                      onChange={(e) => handleWeeklyInputChange(bungalow.id, "tds", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-alkalinity`} className="text-xs">Alkalinity</Label>
                    <Input
                      id={`${bungalow.id}-alkalinity`}
                      type="number"
                      step="0.01"
                      value={weeklyReads[bungalow.id]?.alkalinity || ""}
                      onChange={(e) => handleWeeklyInputChange(bungalow.id, "alkalinity", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-calcium`} className="text-xs">Calcium Hardness</Label>
                    <Input
                      id={`${bungalow.id}-calcium`}
                      type="number"
                      step="0.01"
                      value={weeklyReads[bungalow.id]?.calciumHardness || ""}
                      onChange={(e) => handleWeeklyInputChange(bungalow.id, "calciumHardness", e.target.value)}
                      className="h-8 text-sm print:h-6 print:text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${bungalow.id}-lsi`} className="text-xs">LSI</Label>
                    <Input
                      id={`${bungalow.id}-lsi`}
                      type="number"
                      value={weeklyReads[bungalow.id]?.lsi !== null ? weeklyReads[bungalow.id].lsi : ""}
                      readOnly
                      placeholder="Auto"
                      className="h-8 text-sm print:h-6 print:text-xs bg-muted"
                    />
                    {weeklyReads[bungalow.id]?.lsi !== null && (
                      <p className="text-xs mt-1">
                        {weeklyReads[bungalow.id].lsi! < -0.5 ? (
                          <span className="text-destructive font-medium">⚠️ Corrosive</span>
                        ) : weeklyReads[bungalow.id].lsi! > 0.5 ? (
                          <span className="text-destructive font-medium">⚠️ Scale-Forming</span>
                        ) : (
                          <span className="text-green-600 font-medium">✓ Balanced</span>
                        )}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex justify-between items-center print:hidden">
          <Button variant="outline" onClick={() => navigate("/")}>
            ← Back
          </Button>
          <div className="flex gap-2 items-center">
            <Button variant="outline" onClick={() => navigate("/bungalow-analytics")}>
              View Analytics Report
            </Button>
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
            <CardTitle className="text-2xl">Polynesian Bungalows - All Units</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="daily" className="w-full">
              <TabsList className="grid w-full grid-cols-2 print:hidden">
                <TabsTrigger value="daily">Daily Reads</TabsTrigger>
                <TabsTrigger value="weekly">TDS (Weekly Reads)</TabsTrigger>
              </TabsList>

              <TabsContent value="daily" className="mt-6">
                <div className="flex justify-end mb-4 print:hidden">
                  <Button onClick={handleSave}>Save All Daily Reads</Button>
                </div>
                <div>
                  {renderBungalowGroup(1, 10, "Polynesian Bungalows 1-10")}
                  {renderBungalowGroup(11, 20, "Polynesian Bungalows 11-20")}
                </div>
              </TabsContent>

              <TabsContent value="weekly" className="mt-6">
                <div className="flex justify-end mb-4 print:hidden">
                  <Button onClick={handleSaveWeekly}>Save All Weekly Reads</Button>
                </div>
                <div>
                  {renderWeeklyBungalowGroup(1, 10, "Polynesian Bungalows 1-10")}
                  {renderWeeklyBungalowGroup(11, 20, "Polynesian Bungalows 11-20")}
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default BungalowReads;