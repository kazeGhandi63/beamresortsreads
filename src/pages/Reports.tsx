import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Printer, Pencil, Trash2, ChevronDown, ChevronRight, Calendar as CalendarIcon } from "lucide-react";
import { format, getDay } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type DailyRead = {
  id: string;
  pool_id: string;
  read_date: string;
  chlorine: number | null;
  ph: number | null;
  temperature: number | null;
  flow: number | null;
  influent: number | null;
  effluent: number | null;
  work_order_temp: string | null;
  work_order_flow: string | null;
  pools: { name: string; resorts: { name: string } };
  profiles: { pool_attendant: string };
};

type WeeklyRead = {
  id: string;
  read_date: string;
  tds: number | null;
  alkalinity: number | null;
  calcium_hardness: number | null;
  saturation_index: number | null;
  pools: { name: string; resorts: { name: string } };
  profiles: { pool_attendant: string };
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const Reports = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [dailyReads, setDailyReads] = useState<DailyRead[]>([]);
  const [weeklyReads, setWeeklyReads] = useState<WeeklyRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDailyReads, setSelectedDailyReads] = useState<Set<string>>(new Set());
  const [editingDailyRead, setEditingDailyRead] = useState<DailyRead | null>(null);
  const [editingWeeklyRead, setEditingWeeklyRead] = useState<WeeklyRead | null>(null);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [dateFilter, setDateFilter] = useState<string | null>(null);
  const [selectedWeeklyDate, setSelectedWeeklyDate] = useState<Date | undefined>(undefined);
  const [weeklyDateFilter, setWeeklyDateFilter] = useState<string | null>(null);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    fetchReads();
  };

  const isBungalowPool = (poolName: string) => {
    return poolName.toLowerCase().includes('bungalow');
  };

  const groupReadsByWeekday = () => {
    const grouped: { [key: string]: DailyRead[] } = {};
    
    dailyReads.forEach(read => {
      // Parse date as local date to avoid timezone issues
      const [year, month, day] = read.read_date.split('-').map(Number);
      const localDate = new Date(year, month - 1, day);
      const dayOfWeek = getDay(localDate);
      const dayName = WEEKDAYS[dayOfWeek];
      
      if (!grouped[dayName]) {
        grouped[dayName] = [];
      }
      grouped[dayName].push(read);
    });
    
    // Sort reads within each day by pool number
    Object.keys(grouped).forEach(dayName => {
      grouped[dayName].sort((a, b) => {
        const poolNameA = a.pools.name;
        const poolNameB = b.pools.name;
        
        // Extract numbers from pool names
        const numA = parseInt(poolNameA.match(/\d+/)?.[0] || '0');
        const numB = parseInt(poolNameB.match(/\d+/)?.[0] || '0');
        
        return numA - numB;
      });
    });
    
    return grouped;
  };

  const toggleDay = (dayName: string) => {
    const newExpanded = new Set(expandedDays);
    if (newExpanded.has(dayName)) {
      newExpanded.delete(dayName);
    } else {
      newExpanded.add(dayName);
    }
    setExpandedDays(newExpanded);
  };

  const fetchReads = async () => {
    setLoading(true);
    
    let dailyQuery = supabase
      .from("daily_reads")
      .select(`
        *,
        pools (name, resorts (name)),
        profiles (pool_attendant)
      `)
      .order("read_date", { ascending: false });
    
    if (dateFilter) {
      dailyQuery = dailyQuery.eq("read_date", dateFilter);
    } else {
      dailyQuery = dailyQuery.limit(100);
    }
    
    const { data: dailyData, error: dailyError } = await dailyQuery;

    if (dailyError) {
      toast({ title: "Error", description: dailyError.message, variant: "destructive" });
    } else {
      setDailyReads(dailyData || []);
    }

    let weeklyQuery = supabase
      .from("weekly_reads")
      .select(`
        *,
        pools (name, resorts (name)),
        profiles (pool_attendant)
      `)
      .order("read_date", { ascending: false });
    
    if (weeklyDateFilter) {
      weeklyQuery = weeklyQuery.eq("read_date", weeklyDateFilter);
    } else {
      weeklyQuery = weeklyQuery.limit(100);
    }
    
    const { data: weeklyData, error: weeklyError } = await weeklyQuery;

    if (weeklyError) {
      toast({ title: "Error", description: weeklyError.message, variant: "destructive" });
    } else {
      setWeeklyReads(weeklyData || []);
    }

    setLoading(false);
  };

  const getLSIStatus = (lsi: number | null) => {
    if (lsi === null) return "-";
    if (lsi < -0.5) return "⚠️ Corrosive";
    if (lsi > 0.5) return "⚠️ Scale-Forming";
    return "✓ Balanced";
  };

  const getChlorineFeeding = (chlorine: number | null) => {
    if (!chlorine) return "";
    
    if (chlorine >= 1.0 && chlorine <= 2.0) return "Fed: 20 min";
    if (chlorine >= 2.2 && chlorine <= 3.0) return "Fed: 15 min";
    if (chlorine >= 3.2 && chlorine <= 4.0) return "Fed: 10 min";
    return "";
  };

  const getAcidFeeding = (ph: number | null) => {
    if (!ph) return "";
    
    if (ph >= 7.8) return "Fed: 1 min";
    return "";
  };

  const getDrainFill = (ph: number | null) => {
    if (!ph) return "";
    
    if (ph >= 6.8 && ph <= 7.0) return "5 min";
    return "";
  };

  const toggleDailyRead = (id: string) => {
    const newSelected = new Set(selectedDailyReads);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedDailyReads(newSelected);
  };

  const toggleAllDailyReads = () => {
    if (selectedDailyReads.size === dailyReads.length) {
      setSelectedDailyReads(new Set());
    } else {
      setSelectedDailyReads(new Set(dailyReads.map(r => r.id)));
    }
  };

  const handleDeleteDailyRead = async (id: string) => {
    const { error } = await supabase.from("daily_reads").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Daily read deleted successfully" });
      fetchReads();
    }
  };

  const handleDeleteWeeklyRead = async (id: string) => {
    const { error } = await supabase.from("weekly_reads").delete().eq("id", id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Weekly read deleted successfully" });
      fetchReads();
    }
  };

  const handleUpdateDailyRead = async () => {
    if (!editingDailyRead) return;

    const { error } = await supabase
      .from("daily_reads")
      .update({
        chlorine: editingDailyRead.chlorine,
        ph: editingDailyRead.ph,
        temperature: editingDailyRead.temperature,
        flow: editingDailyRead.flow,
        influent: editingDailyRead.influent,
        effluent: editingDailyRead.effluent,
      })
      .eq("id", editingDailyRead.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Daily read updated successfully" });
      setEditingDailyRead(null);
      fetchReads();
    }
  };

  const handleUpdateWeeklyRead = async () => {
    if (!editingWeeklyRead) return;

    const { error } = await supabase
      .from("weekly_reads")
      .update({
        tds: editingWeeklyRead.tds,
        alkalinity: editingWeeklyRead.alkalinity,
        calcium_hardness: editingWeeklyRead.calcium_hardness,
        saturation_index: editingWeeklyRead.saturation_index,
      })
      .eq("id", editingWeeklyRead.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Weekly read updated successfully" });
      setEditingWeeklyRead(null);
      fetchReads();
    }
  };

  const handleCopyToSchedule = async () => {
    if (selectedDailyReads.size === 0) {
      toast({ title: "No reads selected", description: "Please select at least one read to copy", variant: "destructive" });
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const selectedReadsData = dailyReads.filter(read => selectedDailyReads.has(read.id));
    
    // Calculate current week number (1 or 2)
    const now = new Date();
    const epochDate = new Date(1970, 0, 4);
    const diffTime = now.getTime() - epochDate.getTime();
    const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7));
    const currentWeek = (diffWeeks % 2) + 1;

    try {
      for (const read of selectedReadsData) {
        // Parse date as local date to avoid timezone issues
        const [year, month, day] = read.read_date.split('-').map(Number);
        const localDate = new Date(year, month - 1, day);
        const dayOfWeek = getDay(localDate);
        
        await supabase
          .from("rolling_daily_reads")
          .upsert({
            pool_id: read.pool_id,
            user_id: user.id,
            week_number: currentWeek,
            day_of_week: dayOfWeek,
            chlorine: read.chlorine,
            ph: read.ph,
            temperature: read.temperature,
            flow: read.flow,
            effluent: read.effluent,
            influent: read.influent,
          }, {
            onConflict: "pool_id,week_number,day_of_week"
          });
      }

      toast({ 
        title: "Success", 
        description: `${selectedReadsData.length} reads copied to Weekly Schedule (Week ${currentWeek})` 
      });
      setSelectedDailyReads(new Set());
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    }
  };

  const handlePrintWeekly = () => {
    if (weeklyReads.length === 0) {
      toast({ title: "No reads to print", description: "No weekly reads available", variant: "destructive" });
      return;
    }

    const sortedReads = [...weeklyReads].sort((a, b) => {
      const poolNameA = a.pools.name;
      const poolNameB = b.pools.name;
      const numA = parseInt(poolNameA.match(/\d+/)?.[0] || '0');
      const numB = parseInt(poolNameB.match(/\d+/)?.[0] || '0');
      return numA - numB;
    });
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>Weekly Reads (TDS) Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { text-align: center; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; font-weight: bold; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            @media print {
              body { margin: 0; }
              @page { margin: 0.5cm; }
            }
          </style>
        </head>
        <body>
          <h1>Weekly Reads (TDS) Report</h1>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Resort</th>
                <th>Pool</th>
                <th>Attendant</th>
                <th>TDS</th>
                <th>Alkalinity</th>
                <th>Calcium Hardness</th>
                <th>LSI</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${sortedReads.map(read => {
                const [year, month, day] = read.read_date.split('-').map(Number);
                const localDate = new Date(year, month - 1, day);
                return `
                <tr>
                  <td>${format(localDate, "MMM d, yyyy")}</td>
                  <td>${read.pools.resorts.name}</td>
                  <td>${read.pools.name}</td>
                  <td>${read.profiles.pool_attendant}</td>
                  <td>${read.tds ?? "-"}</td>
                  <td>${read.alkalinity ?? "-"}</td>
                  <td>${read.calcium_hardness ?? "-"}</td>
                  <td>${read.saturation_index ?? "-"}</td>
                  <td>${getLSIStatus(read.saturation_index)}</td>
                </tr>
              `;
              }).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const handlePrint = () => {
    if (selectedDailyReads.size === 0) {
      toast({ title: "No reads selected", description: "Please select at least one read to print", variant: "destructive" });
      return;
    }

    const selectedReadsData = dailyReads.filter(read => selectedDailyReads.has(read.id));
    
    // Sort by pool number numerically
    selectedReadsData.sort((a, b) => {
      const poolNameA = a.pools.name;
      const poolNameB = b.pools.name;
      
      // Extract numbers from pool names
      const numA = parseInt(poolNameA.match(/\d+/)?.[0] || '0');
      const numB = parseInt(poolNameB.match(/\d+/)?.[0] || '0');
      
      return numA - numB;
    });
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const isBungalows = selectedReadsData.some(read => isBungalowPool(read.pools.name));

    printWindow.document.write(`
      <html>
        <head>
          <title>Daily Reads Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { text-align: center; margin-bottom: 20px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; font-weight: bold; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .footer {
              margin-top: 30px;
              padding: 15px;
              background-color: #f5f5f5;
              border: 1px solid #ddd;
              border-radius: 4px;
            }
            .footer p {
              margin: 5px 0;
              font-size: 14px;
            }
            .footer strong {
              font-weight: bold;
            }
            @media print {
              body { margin: 0; }
              @page { margin: 0.5cm; }
            }
          </style>
        </head>
        <body>
          <h1>Daily Reads Report</h1>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Resort</th>
                <th>Pool</th>
                <th>Attendant</th>
                <th>Chlorine</th>
                <th>pH</th>
                <th>Temp (°F)</th>
                <th>W.O# (Temp)</th>
                <th>Flow</th>
                <th>W.O# (Flow)</th>
                ${isBungalows ? '<th>Fed Chlorine</th><th>Fed Acid</th>' : '<th>Influent</th><th>Effluent</th>'}
                <th>Drain/Fill</th>
              </tr>
            </thead>
            <tbody>
              ${selectedReadsData.map(read => {
                const [year, month, day] = read.read_date.split('-').map(Number);
                const localDate = new Date(year, month - 1, day);
                return `
                <tr>
                  <td>${format(localDate, "MMM d, yyyy")}</td>
                  <td>${read.pools.resorts.name}</td>
                  <td>${read.pools.name}</td>
                  <td>${read.profiles.pool_attendant}</td>
                  <td>${read.chlorine ?? "-"}</td>
                  <td>${read.ph ?? "-"}</td>
                  <td>${read.temperature ?? "-"}</td>
                  <td>${read.work_order_temp ?? "-"}</td>
                  <td>${read.flow ?? "-"}</td>
                  <td>${read.work_order_flow ?? "-"}</td>
                  ${isBungalows ? `<td>${getChlorineFeeding(read.chlorine)}</td><td>${getAcidFeeding(read.ph)}</td>` : `<td>${read.influent ?? "-"}</td><td>${read.effluent ?? "-"}</td>`}
                  <td>${getDrainFill(read.ph) || "-"}</td>
                </tr>
              `;
              }).join('')}
            </tbody>
          </table>
          <div class="footer">
            <p style="font-weight: bold; margin-bottom: 10px;">Acceptable Levels:</p>
            <p><strong>Chlorine:</strong> Pool 1 - 10 ppm; Spas 2 - 5 ppm; APA and IWF 2-10 ppm</p>
            <p><strong>pH:</strong> 7.0 - 7.8</p>
          </div>
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  if (loading) return <div className="min-h-screen bg-background p-4">Loading...</div>;

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex justify-between items-center">
          <Button variant="outline" onClick={() => navigate("/")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold">Saved Reports</h1>
          <div className="w-20" />
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Historical Reads</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="daily" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="daily">Daily Reads</TabsTrigger>
                <TabsTrigger value="weekly">Weekly Reads (TDS)</TabsTrigger>
              </TabsList>

              <TabsContent value="daily" className="mt-6">
                <div className="mb-4 flex gap-2 items-center justify-between">
                  <div className="flex gap-2">
                    <Button onClick={handlePrint} disabled={selectedDailyReads.size === 0}>
                      <Printer className="mr-2 h-4 w-4" />
                      Print Selected ({selectedDailyReads.size})
                    </Button>
                    <Button onClick={handleCopyToSchedule} disabled={selectedDailyReads.size === 0} variant="secondary">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      Copy to Weekly Schedule ({selectedDailyReads.size})
                    </Button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-[240px] justify-start text-left font-normal">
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
                              setDateFilter(format(date, "yyyy-MM-dd"));
                            } else {
                              setDateFilter(null);
                            }
                            fetchReads();
                          }}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    {dateFilter && (
                      <Button 
                        variant="ghost" 
                        onClick={() => {
                          setSelectedDate(undefined);
                          setDateFilter(null);
                          fetchReads();
                        }}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>
                
                {dailyReads.length === 0 ? (
                  <div className="text-center text-muted-foreground py-8">
                    No daily reads found
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(() => {
                      const groupedReads = groupReadsByWeekday();
                      return WEEKDAYS.map((dayName) => {
                        const dayReads = groupedReads[dayName] || [];
                        if (dayReads.length === 0) return null;
                      
                      const isExpanded = expandedDays.has(dayName);
                      
                      return (
                        <Collapsible
                          key={dayName}
                          open={isExpanded}
                          onOpenChange={() => toggleDay(dayName)}
                        >
                          <Card>
                            <CollapsibleTrigger className="w-full">
                               <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                                 <div className="flex items-center justify-between">
                                   <CardTitle className="text-lg flex items-center gap-2">
                                     {isExpanded ? (
                                       <ChevronDown className="h-5 w-5" />
                                     ) : (
                                       <ChevronRight className="h-5 w-5" />
                                     )}
                                     {dayName}
                                     <span className="text-sm font-normal text-muted-foreground ml-2">
                                       {(() => {
                                         const [year, month, day] = dayReads[0].read_date.split('-').map(Number);
                                         const localDate = new Date(year, month - 1, day);
                                         return format(localDate, "- MMM d, yyyy");
                                       })()}
                                     </span>
                                   </CardTitle>
                                   <span className="text-sm text-muted-foreground">
                                     {dayReads.length} {dayReads.length === 1 ? 'read' : 'reads'}
                                   </span>
                                 </div>
                               </CardHeader>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <CardContent className="pt-0">
                                <div className="overflow-x-auto">
                                  <Table>
                                    <TableHeader>
                                      <TableRow>
                                        <TableHead className="w-12">
                                          <Checkbox 
                                            checked={dayReads.every(read => selectedDailyReads.has(read.id))}
                                            onCheckedChange={(checked) => {
                                              const newSelected = new Set(selectedDailyReads);
                                              dayReads.forEach(read => {
                                                if (checked) {
                                                  newSelected.add(read.id);
                                                } else {
                                                  newSelected.delete(read.id);
                                                }
                                              });
                                              setSelectedDailyReads(newSelected);
                                            }}
                                          />
                                        </TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Resort</TableHead>
                                        <TableHead>Pool</TableHead>
                                        <TableHead>Attendant</TableHead>
                                         <TableHead>Chlorine</TableHead>
                                         <TableHead>pH</TableHead>
                                         <TableHead>Temp (°F)</TableHead>
                                         <TableHead>W.O# (Temp)</TableHead>
                                         <TableHead>Flow</TableHead>
                                         <TableHead>W.O# (Flow)</TableHead>
                                         {!isBungalowPool(dayReads[0]?.pools.name || '') && (
                                           <>
                                             <TableHead>Influent</TableHead>
                                             <TableHead>Effluent</TableHead>
                                           </>
                                         )}
                                         {isBungalowPool(dayReads[0]?.pools.name || '') && (
                                           <>
                                             <TableHead>Fed Chlorine</TableHead>
                                             <TableHead>Fed Acid</TableHead>
                                           </>
                                         )}
                                         <TableHead>Drain/Fill</TableHead>
                                         <TableHead>Actions</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {dayReads.map((read) => (
                                        <TableRow key={read.id}>
                                          <TableCell>
                                            <Checkbox 
                                              checked={selectedDailyReads.has(read.id)}
                                              onCheckedChange={() => toggleDailyRead(read.id)}
                                            />
                                          </TableCell>
                      <TableCell>{(() => {
                        const [year, month, day] = read.read_date.split('-').map(Number);
                        const localDate = new Date(year, month - 1, day);
                        return format(localDate, "MMM d, yyyy");
                      })()}</TableCell>
                                          <TableCell>{read.pools.resorts.name}</TableCell>
                                          <TableCell>{read.pools.name}</TableCell>
                                          <TableCell>{read.profiles.pool_attendant}</TableCell>
                                           <TableCell>{read.chlorine ?? "-"}</TableCell>
                                           <TableCell>{read.ph ?? "-"}</TableCell>
                                           <TableCell>{read.temperature ?? "-"}</TableCell>
                                           <TableCell>{read.work_order_temp ?? "-"}</TableCell>
                                           <TableCell>{read.flow ?? "-"}</TableCell>
                                           <TableCell>{read.work_order_flow ?? "-"}</TableCell>
                                           {!isBungalowPool(read.pools.name) && (
                                             <>
                                               <TableCell className="text-xs">{read.influent ?? "-"}</TableCell>
                                               <TableCell className="text-xs">{read.effluent ?? "-"}</TableCell>
                                             </>
                                           )}
                                           {isBungalowPool(read.pools.name) && (
                                             <>
                                               <TableCell className="text-xs">{getChlorineFeeding(read.chlorine)}</TableCell>
                                               <TableCell className="text-xs">{getAcidFeeding(read.ph)}</TableCell>
                                             </>
                                           )}
                                           <TableCell className="text-xs">{getDrainFill(read.ph) || "-"}</TableCell>
                                          <TableCell>
                                            <div className="flex gap-2">
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => setEditingDailyRead(read)}
                                              >
                                                <Pencil className="h-4 w-4" />
                                              </Button>
                                              <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleDeleteDailyRead(read.id)}
                                              >
                                                <Trash2 className="h-4 w-4" />
                                              </Button>
                                            </div>
                                          </TableCell>
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              </CardContent>
                            </CollapsibleContent>
                          </Card>
                        </Collapsible>
                      );
                    });
                    })()}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="weekly" className="mt-6">
                <div className="mb-4 flex gap-2 items-center justify-between">
                  <div className="flex gap-2">
                    <Button onClick={handlePrintWeekly} disabled={weeklyReads.length === 0}>
                      <Printer className="mr-2 h-4 w-4" />
                      Print All Weekly Reads
                    </Button>
                  </div>
                  <div className="flex gap-2 items-center">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-[240px] justify-start text-left font-normal">
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {selectedWeeklyDate ? format(selectedWeeklyDate, "PPP") : <span>Pick a date</span>}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="end">
                        <Calendar
                          mode="single"
                          selected={selectedWeeklyDate}
                          onSelect={(date) => {
                            setSelectedWeeklyDate(date);
                            setWeeklyDateFilter(date ? format(date, "yyyy-MM-dd") : null);
                          }}
                        />
                      </PopoverContent>
                    </Popover>
                    {weeklyDateFilter && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setWeeklyDateFilter(null);
                          setSelectedWeeklyDate(undefined);
                          fetchReads();
                        }}
                      >
                        Clear Filter
                      </Button>
                    )}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Resort</TableHead>
                        <TableHead>Pool</TableHead>
                        <TableHead>Attendant</TableHead>
                        <TableHead>TDS</TableHead>
                        <TableHead>Alkalinity</TableHead>
                        <TableHead>Calcium Hardness</TableHead>
                        <TableHead>LSI</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {weeklyReads.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={10} className="text-center text-muted-foreground">
                            No weekly reads found
                          </TableCell>
                        </TableRow>
                      ) : (
                        weeklyReads.map((read) => (
                          <TableRow key={read.id}>
                                <TableCell>{(() => {
                                  const [year, month, day] = read.read_date.split('-').map(Number);
                                  const localDate = new Date(year, month - 1, day);
                                  return format(localDate, "MMM d, yyyy");
                                })()}</TableCell>
                            <TableCell>{read.pools.resorts.name}</TableCell>
                            <TableCell>{read.pools.name}</TableCell>
                            <TableCell>{read.profiles.pool_attendant}</TableCell>
                            <TableCell>{read.tds ?? "-"}</TableCell>
                            <TableCell>{read.alkalinity ?? "-"}</TableCell>
                            <TableCell>{read.calcium_hardness ?? "-"}</TableCell>
                            <TableCell>{read.saturation_index ?? "-"}</TableCell>
                            <TableCell>
                              <span className={
                                read.saturation_index === null ? "" :
                                read.saturation_index < -0.5 || read.saturation_index > 0.5 
                                  ? "text-destructive font-medium" 
                                  : "text-green-600 font-medium"
                              }>
                                {getLSIStatus(read.saturation_index)}
                              </span>
                            </TableCell>
                            <TableCell>
                              <div className="flex gap-2">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => setEditingWeeklyRead(read)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleDeleteWeeklyRead(read.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* Disclaimer */}
        <div className="p-4 bg-muted rounded-lg text-sm text-muted-foreground">
          <p className="font-semibold mb-2">Acceptable Levels:</p>
          <p><strong>Chlorine:</strong> Pool 1 - 10 ppm; Spas 2 - 5 ppm; APA and IWF 2-10 ppm</p>
          <p><strong>pH:</strong> 7.0 - 7.8</p>
        </div>
      </div>

      {/* Edit Daily Read Dialog */}
      <Dialog open={!!editingDailyRead} onOpenChange={(open) => !open && setEditingDailyRead(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Daily Read</DialogTitle>
          </DialogHeader>
          {editingDailyRead && (
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="chlorine">Chlorine</Label>
                <Input
                  id="chlorine"
                  type="number"
                  step="0.1"
                  value={editingDailyRead.chlorine ?? ""}
                  onChange={(e) => setEditingDailyRead({
                    ...editingDailyRead,
                    chlorine: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ph">pH</Label>
                <Input
                  id="ph"
                  type="number"
                  step="0.1"
                  value={editingDailyRead.ph ?? ""}
                  onChange={(e) => setEditingDailyRead({
                    ...editingDailyRead,
                    ph: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="temperature">Temperature (°F)</Label>
                <Input
                  id="temperature"
                  type="number"
                  step="0.1"
                  value={editingDailyRead.temperature ?? ""}
                  onChange={(e) => setEditingDailyRead({
                    ...editingDailyRead,
                    temperature: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="flow">Flow</Label>
                <Input
                  id="flow"
                  type="number"
                  step="0.1"
                  value={editingDailyRead.flow ?? ""}
                  onChange={(e) => setEditingDailyRead({
                    ...editingDailyRead,
                    flow: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="influent">Influent</Label>
                <Input
                  id="influent"
                  type="number"
                  step="0.1"
                  value={editingDailyRead.influent ?? ""}
                  onChange={(e) => setEditingDailyRead({
                    ...editingDailyRead,
                    influent: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="effluent">Effluent</Label>
                <Input
                  id="effluent"
                  type="number"
                  step="0.1"
                  value={editingDailyRead.effluent ?? ""}
                  onChange={(e) => setEditingDailyRead({
                    ...editingDailyRead,
                    effluent: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingDailyRead(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateDailyRead}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Weekly Read Dialog */}
      <Dialog open={!!editingWeeklyRead} onOpenChange={(open) => !open && setEditingWeeklyRead(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Weekly Read</DialogTitle>
          </DialogHeader>
          {editingWeeklyRead && (
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor="tds">TDS</Label>
                <Input
                  id="tds"
                  type="number"
                  step="0.1"
                  value={editingWeeklyRead.tds ?? ""}
                  onChange={(e) => setEditingWeeklyRead({
                    ...editingWeeklyRead,
                    tds: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="alkalinity">Alkalinity</Label>
                <Input
                  id="alkalinity"
                  type="number"
                  step="0.1"
                  value={editingWeeklyRead.alkalinity ?? ""}
                  onChange={(e) => setEditingWeeklyRead({
                    ...editingWeeklyRead,
                    alkalinity: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="calcium_hardness">Calcium Hardness</Label>
                <Input
                  id="calcium_hardness"
                  type="number"
                  step="0.1"
                  value={editingWeeklyRead.calcium_hardness ?? ""}
                  onChange={(e) => setEditingWeeklyRead({
                    ...editingWeeklyRead,
                    calcium_hardness: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="saturation_index">Saturation Index (LSI)</Label>
                <Input
                  id="saturation_index"
                  type="number"
                  step="0.01"
                  value={editingWeeklyRead.saturation_index ?? ""}
                  onChange={(e) => setEditingWeeklyRead({
                    ...editingWeeklyRead,
                    saturation_index: e.target.value ? parseFloat(e.target.value) : null
                  })}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingWeeklyRead(null)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateWeeklyRead}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Reports;
