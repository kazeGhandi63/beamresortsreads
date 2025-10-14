import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Plus, ArrowLeft, Droplet, TestTube, CheckCircle2, Trash2, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

type Bungalow = {
  id: string;
  name: string;
  location: string | null;
  created_at: string;
  user_id: string;
};

type Treatment = {
  id: string;
  bungalow_id: string;
  treatment_date: string;
  alkalinity_reading: number | null;
  calcium_reading: number | null;
  alkalinity_treatment_cups: number | null;
  calcium_treatment_cups: number | null;
  notes: string | null;
  created_at: string;
  user_id: string;
};

type BungalowWithTreatments = Bungalow & {
  treatments: Treatment[];
};

type TreatmentsByDate = {
  date: string;
  treatments: (Treatment & { bungalow: Bungalow })[];
};

const WaterBalanced = () => {
  const [treatmentsByDate, setTreatmentsByDate] = useState<TreatmentsByDate[]>([]);
  const [bungalows, setBungalows] = useState<Bungalow[]>([]);
  const [selectedBungalowId, setSelectedBungalowId] = useState<string | null>(null);
  const [showBungalowDialog, setShowBungalowDialog] = useState(false);
  const [showTreatmentDialog, setShowTreatmentDialog] = useState(false);
  const [newBungalowName, setNewBungalowName] = useState("");
  const [newBungalowLocation, setNewBungalowLocation] = useState("");
  const [alkalinityReading, setAlkalinityReading] = useState("");
  const [calciumReading, setCalciumReading] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedForPrint, setSelectedForPrint] = useState<Set<string>>(new Set());
  const [bungalowToDelete, setBungalowToDelete] = useState<string | null>(null);
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    fetchTreatmentsAndBungalows();
  }, []);

  const fetchTreatmentsAndBungalows = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Fetch bungalows
    const { data: bungalowsData, error: bungalowsError } = await (supabase as any)
      .from("bungalows")
      .select("*")
      .eq("user_id", user.id);

    if (bungalowsError) {
      toast({ title: "Error", description: bungalowsError.message, variant: "destructive" });
      return;
    }

    const bungalowsList = (bungalowsData as Bungalow[]) || [];
    
    // Sort bungalows numerically
    const sortedBungalows = bungalowsList.sort((a, b) => {
      const numA = parseInt(a.name.match(/\d+/)?.[0] || '0');
      const numB = parseInt(b.name.match(/\d+/)?.[0] || '0');
      return numA - numB;
    });
    
    setBungalows(sortedBungalows);

    // Fetch all treatments
    const { data: treatmentsData, error: treatmentsError } = await (supabase as any)
      .from("treatments")
      .select("*")
      .eq("user_id", user.id)
      .order("treatment_date", { ascending: false });

    if (treatmentsError) {
      toast({ title: "Error", description: treatmentsError.message, variant: "destructive" });
      return;
    }

    const treatments = (treatmentsData as Treatment[]) || [];

    // Group treatments by date
    const grouped = treatments.reduce((acc: { [key: string]: (Treatment & { bungalow: Bungalow })[] }, treatment) => {
      const bungalow = sortedBungalows.find(b => b.id === treatment.bungalow_id);
      if (!bungalow) return acc;

      const date = treatment.treatment_date;
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push({ ...treatment, bungalow });
      return acc;
    }, {});

    // Convert to array and sort by date (most recent first)
    const treatmentsByDateArray = Object.entries(grouped)
      .map(([date, treatments]) => ({
        date,
        treatments: treatments.sort((a, b) => {
          const numA = parseInt(a.bungalow.name.match(/\d+/)?.[0] || '0');
          const numB = parseInt(b.bungalow.name.match(/\d+/)?.[0] || '0');
          return numA - numB;
        }),
      }))
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    setTreatmentsByDate(treatmentsByDateArray);

    // Auto-expand the most recent date
    if (treatmentsByDateArray.length > 0) {
      setExpandedDates(new Set([treatmentsByDateArray[0].date]));
    }
  };

  const calculateAlkalinityTreatment = (reading: number): number => {
    if (reading < 80) return 2;
    if (reading >= 80 && reading <= 100) return 1.5;
    if (reading > 100 && reading <= 120) return 1;
    return 0;
  };

  const calculateCalciumTreatment = (reading: number): number => {
    if (reading < 125) return 2;
    if (reading >= 125 && reading <= 150) return 1.5;
    if (reading > 150 && reading <= 175) return 1;
    return 0;
  };

  const getAlkalinitySuggestion = (reading: number): string => {
    if (reading < 80) return "Alkalinity is too low. Add bicarb to raise it to 80-120 ppm range.";
    if (reading > 120) return "Alkalinity is too high. Add acid to lower it to 80-120 ppm range.";
    return "";
  };

  const getCalciumSuggestion = (reading: number): string => {
    if (reading < 200) return "Calcium hardness is too low. Add calcium increaser to raise it to 200-400 ppm range.";
    if (reading > 400) return "Calcium hardness is too high. Consider diluting with fresh water.";
    return "";
  };

  const getAvailableBungalows = () => {
    const today = new Date().getDay(); // 0 = Sunday, 3 = Wednesday
    
    // Sunday: 1-10, Wednesday: 11-20
    if (today === 0) {
      return Array.from({ length: 10 }, (_, i) => `Bungalow ${i + 1}`);
    } else if (today === 3) {
      return Array.from({ length: 10 }, (_, i) => `Bungalow ${i + 11}`);
    }
    
    // For other days, show all 20 bungalows
    return Array.from({ length: 20 }, (_, i) => `Bungalow ${i + 1}`);
  };

  const handleBungalowSelect = async (bungalowName: string) => {
    setNewBungalowName(bungalowName);
    
    // Fetch today's TDS readings for this bungalow
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Get the pool_id from the pools table that matches this bungalow name
    const { data: poolData } = await supabase
      .from("pools")
      .select("id")
      .eq("name", bungalowName)
      .maybeSingle();

    if (poolData) {
      // Fetch today's weekly read for this pool
      const today = new Date().toISOString().split('T')[0];
      const { data: weeklyReadData } = await supabase
        .from("weekly_reads")
        .select("*")
        .eq("pool_id", poolData.id)
        .eq("user_id", user.id)
        .eq("read_date", today)
        .maybeSingle();

      if (weeklyReadData) {
        // Auto-populate with today's TDS readings
        setAlkalinityReading(weeklyReadData.alkalinity?.toString() || "");
        setCalciumReading(weeklyReadData.calcium_hardness?.toString() || "");
      } else {
        // Clear readings if no data found
        setAlkalinityReading("");
        setCalciumReading("");
      }
    }
  };

  const handleAddBungalow = async () => {
    if (!newBungalowName.trim()) {
      toast({ title: "Error", description: "Bungalow name is required", variant: "destructive" });
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Check if bungalow already exists
    const { data: existingBungalow } = await supabase
      .from("bungalows")
      .select("id")
      .eq("name", newBungalowName)
      .eq("user_id", user.id)
      .maybeSingle();

    if (existingBungalow) {
      toast({ title: "Info", description: "This bungalow already exists", variant: "default" });
      setShowBungalowDialog(false);
      
      // Open the treatment dialog for this bungalow instead
      if (alkalinityReading && calciumReading) {
        setSelectedBungalowId(existingBungalow.id);
        setShowTreatmentDialog(true);
      }
      return;
    }

    const { error, data: newBungalowData } = await (supabase as any).from("bungalows").insert({
      name: newBungalowName,
      location: newBungalowLocation || null,
      user_id: user.id,
    }).select().single();

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Bungalow added successfully" });
      
      // If we have readings, open treatment dialog
      if (alkalinityReading && calciumReading && newBungalowData) {
        setSelectedBungalowId(newBungalowData.id);
        setShowBungalowDialog(false);
        setShowTreatmentDialog(true);
      } else {
        setNewBungalowName("");
        setNewBungalowLocation("");
        setAlkalinityReading("");
        setCalciumReading("");
        setShowBungalowDialog(false);
      }
      
      fetchTreatmentsAndBungalows();
    }
  };

  const handleAddTreatment = async () => {
    if (!selectedBungalowId) return;

    const alkReading = parseFloat(alkalinityReading);
    const calcReading = parseFloat(calciumReading);

    if (isNaN(alkReading) || isNaN(calcReading)) {
      toast({ title: "Error", description: "Please enter valid readings", variant: "destructive" });
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const alkTreatment = calculateAlkalinityTreatment(alkReading);
    const calcTreatment = calculateCalciumTreatment(calcReading);

    const { error } = await (supabase as any).from("treatments").insert({
      bungalow_id: selectedBungalowId,
      user_id: user.id,
      alkalinity_reading: alkReading,
      calcium_reading: calcReading,
      alkalinity_treatment_cups: alkTreatment,
      calcium_treatment_cups: calcTreatment,
      notes: notes || null,
      treatment_date: new Date().toISOString().split('T')[0],
    });

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ 
        title: "Treatment Recorded", 
        description: `Add ${alkTreatment} cups bicarb, ${calcTreatment} cups calcium` 
      });
      setAlkalinityReading("");
      setCalciumReading("");
      setNotes("");
      setSelectedBungalowId(null);
      setShowTreatmentDialog(false);
      fetchTreatmentsAndBungalows();
    }
  };

  const openTreatmentDialog = async (bungalowId: string) => {
    setSelectedBungalowId(bungalowId);
    
    // Fetch the latest weekly read for this bungalow to auto-populate
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const bungalow = bungalows.find(b => b.id === bungalowId);
    const bungalowName = bungalow?.name || "";
    
    // Get the pool_id from the pools table that matches this bungalow name
    const { data: poolData } = await supabase
      .from("pools")
      .select("id")
      .eq("name", bungalowName)
      .single();

    if (poolData) {
      // Fetch the most recent weekly read for this pool
      const { data: weeklyReadData } = await supabase
        .from("weekly_reads")
        .select("*")
        .eq("pool_id", poolData.id)
        .eq("user_id", user.id)
        .order("read_date", { ascending: false })
        .limit(1)
        .single();

      if (weeklyReadData) {
        // Auto-populate with the latest TDS readings
        setAlkalinityReading(weeklyReadData.alkalinity?.toString() || "");
        setCalciumReading(weeklyReadData.calcium_hardness?.toString() || "");
      }
    }
    
    setShowTreatmentDialog(true);
  };

  const isBalanced = (treatment?: Treatment) => {
    if (!treatment || !treatment.alkalinity_reading || !treatment.calcium_reading) return false;
    const alkTreatment = calculateAlkalinityTreatment(treatment.alkalinity_reading);
    const calcTreatment = calculateCalciumTreatment(treatment.calcium_reading);
    return alkTreatment === 0 && calcTreatment === 0;
  };

  const handleDeleteBungalow = async (bungalowId: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { error } = await supabase
      .from("bungalows")
      .delete()
      .eq("id", bungalowId)
      .eq("user_id", user.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Success", description: "Bungalow deleted successfully" });
      fetchTreatmentsAndBungalows();
    }
    setBungalowToDelete(null);
  };

  const togglePrintSelection = (bungalowId: string) => {
    const newSelected = new Set(selectedForPrint);
    if (newSelected.has(bungalowId)) {
      newSelected.delete(bungalowId);
    } else {
      newSelected.add(bungalowId);
    }
    setSelectedForPrint(newSelected);
  };

  const toggleAllPrintSelection = () => {
    const allTreatmentIds = treatmentsByDate.flatMap(d => d.treatments.map(t => t.id));
    if (selectedForPrint.size === allTreatmentIds.length) {
      setSelectedForPrint(new Set());
    } else {
      setSelectedForPrint(new Set(allTreatmentIds));
    }
  };

  const toggleDateExpansion = (date: string) => {
    const newExpanded = new Set(expandedDates);
    if (newExpanded.has(date)) {
      newExpanded.delete(date);
    } else {
      newExpanded.add(date);
    }
    setExpandedDates(newExpanded);
  };

  const handlePrint = () => {
    if (selectedForPrint.size === 0) {
      toast({ title: "Info", description: "Please select treatments to print", variant: "default" });
      return;
    }

    // Get selected treatments with their bungalow info
    const treatmentsToPrint = treatmentsByDate.flatMap(d => 
      d.treatments.filter(t => selectedForPrint.has(t.id))
    );
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Water Balanced - Bungalows</title>
        <style>
          @page { size: letter; margin: 0.5in; }
          body { 
            font-family: Arial, sans-serif; 
            margin: 0;
            padding: 20px;
          }
          h1 { 
            text-align: center; 
            font-size: 18px; 
            margin-bottom: 20px;
            border-bottom: 2px solid #000;
            padding-bottom: 10px;
          }
          .grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 15px;
          }
          .card {
            border: 2px solid #333;
            border-radius: 8px;
            padding: 12px;
            break-inside: avoid;
          }
          .header {
            border-bottom: 1px solid #ccc;
            padding-bottom: 8px;
            margin-bottom: 10px;
          }
          .title {
            font-size: 16px;
            font-weight: bold;
          }
          .date {
            font-size: 11px;
            color: #666;
            margin-top: 4px;
          }
          .readings {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            margin-bottom: 10px;
          }
          .reading {
            background: #f5f5f5;
            border-radius: 6px;
            padding: 8px;
            text-align: center;
          }
          .reading-label {
            font-size: 10px;
            color: #666;
            margin-bottom: 4px;
          }
          .reading-value {
            font-size: 18px;
            font-weight: bold;
          }
          .treatment {
            border-top: 1px solid #ccc;
            padding-top: 8px;
          }
          .treatment-title {
            font-weight: bold;
            font-size: 12px;
            margin-bottom: 6px;
          }
          .treatment-item {
            font-size: 11px;
            margin-bottom: 4px;
          }
          .balanced {
            color: #16a34a;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
        <h1>Polynesian Bungalows - Water Balanced Treatment</h1>
        <div class="grid">
          ${treatmentsToPrint.map(treatment => {
            const balanced = isBalanced(treatment);
            const alkTreatment = treatment.alkalinity_reading 
              ? calculateAlkalinityTreatment(treatment.alkalinity_reading)
              : 0;
            const calcTreatment = treatment.calcium_reading
              ? calculateCalciumTreatment(treatment.calcium_reading)
              : 0;

            return `
              <div class="card">
                <div class="header">
                  <div class="title">${treatment.bungalow.name}</div>
                  <div class="date">Reading date: ${new Date(treatment.treatment_date).toLocaleDateString()}</div>
                </div>
                <div class="readings">
                  <div class="reading">
                    <div class="reading-label">Alkalinity</div>
                    <div class="reading-value">${treatment.alkalinity_reading ?? "N/A"}</div>
                  </div>
                  <div class="reading">
                    <div class="reading-label">Calcium</div>
                    <div class="reading-value">${treatment.calcium_reading ?? "N/A"}</div>
                  </div>
                </div>
                <div class="treatment">
                  <div class="treatment-title">Suggested Treatment</div>
                  ${!treatment.alkalinity_reading && !treatment.calcium_reading 
                    ? '<div class="treatment-item">No readings available</div>'
                    : balanced 
                      ? '<div class="treatment-item balanced">✓ Water is balanced. No treatment needed.</div>'
                      : `
                        ${alkTreatment > 0 ? `<div class="treatment-item">💧 Add <strong>${alkTreatment} cups</strong> of Bicarb</div>` : ''}
                        ${calcTreatment > 0 ? `<div class="treatment-item">🧪 Add <strong>${calcTreatment} cups</strong> of Calcium</div>` : ''}
                      `
                  }
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex justify-between items-center print:hidden">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-3xl font-bold">Polynesian Bungalows - All Units</h1>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/bungalow-guidelines")}>
              View Guidelines
            </Button>
            <Button onClick={handlePrint} disabled={selectedForPrint.size === 0}>
              Print Selected ({selectedForPrint.size})
            </Button>
            <Dialog open={showBungalowDialog} onOpenChange={setShowBungalowDialog}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Bungalow
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Bungalow</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="name">Select Bungalow</Label>
                    <Select value={newBungalowName} onValueChange={handleBungalowSelect}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a bungalow" />
                      </SelectTrigger>
                      <SelectContent>
                        {getAvailableBungalows().map((bungalowName) => (
                          <SelectItem key={bungalowName} value={bungalowName}>
                            {bungalowName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-1">
                      {new Date().getDay() === 0 && "Sunday: Bungalows 1-10"}
                      {new Date().getDay() === 3 && "Wednesday: Bungalows 11-20"}
                      {new Date().getDay() !== 0 && new Date().getDay() !== 3 && "All bungalows available"}
                    </p>
                  </div>
                  {alkalinityReading && calciumReading && (
                    <div className="p-3 bg-muted rounded-lg space-y-2">
                      <p className="text-sm font-medium">Today's TDS Readings:</p>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>Alkalinity: <strong>{alkalinityReading}</strong></div>
                        <div>Calcium: <strong>{calciumReading}</strong></div>
                      </div>
                    </div>
                  )}
                  <div>
                    <Label htmlFor="location">Location (Optional)</Label>
                    <Input
                      id="location"
                      value={newBungalowLocation}
                      onChange={(e) => setNewBungalowLocation(e.target.value)}
                      placeholder="e.g., North Wing"
                    />
                  </div>
                  <Button onClick={handleAddBungalow} className="w-full" disabled={!newBungalowName}>
                    {alkalinityReading && calciumReading ? "Add Bungalow & Log Treatment" : "Add Bungalow"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <Tabs defaultValue="water-balanced" className="w-full print:hidden">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="daily-reads" onClick={() => navigate("/bungalows")}>Daily Reads</TabsTrigger>
            <TabsTrigger value="weekly-reads" onClick={() => navigate("/bungalows")}>TDS (Weekly Reads)</TabsTrigger>
            <TabsTrigger value="water-balanced">Water Balanced</TabsTrigger>
          </TabsList>
          <TabsContent value="water-balanced" className="mt-6">
            {treatmentsByDate.length === 0 ? (
              <Card>
                <CardContent className="pt-6">
                  <p className="text-muted-foreground text-center">No treatments logged yet. Add a bungalow and log a treatment to get started.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="flex items-center gap-2 mb-4">
                  <Checkbox
                    checked={selectedForPrint.size === treatmentsByDate.flatMap(d => d.treatments).length}
                    onCheckedChange={toggleAllPrintSelection}
                  />
                  <Label className="cursor-pointer" onClick={toggleAllPrintSelection}>
                    Select All for Print
                  </Label>
                </div>
                <div className="space-y-4">
                  {treatmentsByDate.map((dateGroup) => (
                    <Collapsible
                      key={dateGroup.date}
                      open={expandedDates.has(dateGroup.date)}
                      onOpenChange={() => toggleDateExpansion(dateGroup.date)}
                    >
                      <Card>
                        <CollapsibleTrigger className="w-full">
                          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                            <CardTitle className="flex justify-between items-center">
                              <div className="flex items-center gap-2">
                                <ChevronDown className={`h-5 w-5 transition-transform ${expandedDates.has(dateGroup.date) ? 'rotate-0' : '-rotate-90'}`} />
                                <span>{new Date(dateGroup.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
                              </div>
                              <span className="text-sm text-muted-foreground font-normal">
                                {dateGroup.treatments.length} treatment{dateGroup.treatments.length > 1 ? 's' : ''}
                              </span>
                            </CardTitle>
                          </CardHeader>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <CardContent className="pt-0">
                            <div className="grid md:grid-cols-2 gap-4">
                              {dateGroup.treatments.map((treatment) => {
                                const balanced = isBalanced(treatment);
                                const alkTreatment = treatment.alkalinity_reading 
                                  ? calculateAlkalinityTreatment(treatment.alkalinity_reading)
                                  : 0;
                                const calcTreatment = treatment.calcium_reading
                                  ? calculateCalciumTreatment(treatment.calcium_reading)
                                  : 0;

                                return (
                                  <Card key={treatment.id} className="border-2">
                                    <CardHeader>
                                      <CardTitle className="flex justify-between items-start">
                                        <div className="flex items-start gap-3">
                                          <Checkbox
                                            checked={selectedForPrint.has(treatment.id)}
                                            onCheckedChange={() => togglePrintSelection(treatment.id)}
                                          />
                                          <div className="text-xl">{treatment.bungalow.name}</div>
                                        </div>
                                      </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                      <div className="grid grid-cols-2 gap-4">
                                        <div className="text-center p-3 bg-muted rounded-lg">
                                          <div className="text-xs text-muted-foreground mb-1">Alkalinity</div>
                                          <div className="text-2xl font-bold">
                                            {treatment.alkalinity_reading ?? "N/A"}
                                          </div>
                                        </div>
                                        <div className="text-center p-3 bg-muted rounded-lg">
                                          <div className="text-xs text-muted-foreground mb-1">Calcium</div>
                                          <div className="text-2xl font-bold">
                                            {treatment.calcium_reading ?? "N/A"}
                                          </div>
                                        </div>
                                      </div>

                                      <div className="space-y-2">
                                        <div className="font-semibold text-sm">Suggested Treatment</div>
                                        {!treatment.alkalinity_reading && !treatment.calcium_reading ? (
                                          <div className="text-sm text-muted-foreground">
                                            No readings available.
                                          </div>
                                        ) : balanced ? (
                                          <div className="flex items-center gap-2 text-green-600">
                                            <CheckCircle2 className="h-4 w-4" />
                                            <span className="text-sm">Water is balanced. No treatment needed.</span>
                                          </div>
                                        ) : (
                                          <div className="space-y-2">
                                            {alkTreatment > 0 && (
                                              <div className="flex items-center gap-2 text-blue-600">
                                                <Droplet className="h-4 w-4" />
                                                <span className="text-sm">Add <strong>{alkTreatment} cups</strong> of Bicarb</span>
                                              </div>
                                            )}
                                            {treatment.alkalinity_reading && getAlkalinitySuggestion(treatment.alkalinity_reading) && (
                                              <div className="flex items-start gap-2 text-blue-600">
                                                <Droplet className="h-4 w-4 mt-0.5" />
                                                <p className="text-sm">
                                                  {getAlkalinitySuggestion(treatment.alkalinity_reading)}
                                                </p>
                                              </div>
                                            )}
                                            {calcTreatment > 0 && (
                                              <div className="flex items-center gap-2 text-orange-600">
                                                <TestTube className="h-4 w-4" />
                                                <span className="text-sm">Add <strong>{calcTreatment} cups</strong> of Calcium</span>
                                              </div>
                                            )}
                                            {treatment.calcium_reading && getCalciumSuggestion(treatment.calcium_reading) && (
                                              <div className="flex items-start gap-2 text-orange-600">
                                                <TestTube className="h-4 w-4 mt-0.5" />
                                                <p className="text-sm">
                                                  {getCalciumSuggestion(treatment.calcium_reading)}
                                                </p>
                                              </div>
                                            )}
                                          </div>
                                        )}
                                      </div>

                                      {treatment.notes && (
                                        <div className="text-sm text-muted-foreground border-t pt-2">
                                          <span className="font-medium">Notes:</span> {treatment.notes}
                                        </div>
                                      )}
                                    </CardContent>
                                  </Card>
                                );
                              })}
                            </div>
                          </CardContent>
                        </CollapsibleContent>
                      </Card>
                    </Collapsible>
                  ))}
                </div>
                
                <Card className="mt-6">
                  <CardHeader>
                    <CardTitle>Add New Treatment</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid md:grid-cols-2 gap-4">
                      {bungalows.map((bungalow) => (
                        <Button
                          key={bungalow.id}
                          variant="outline"
                          onClick={() => openTreatmentDialog(bungalow.id)}
                          className="justify-start"
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          {bungalow.name}
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>
        </Tabs>

        <AlertDialog open={bungalowToDelete !== null} onOpenChange={() => setBungalowToDelete(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Bungalow</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this bungalow? This will also delete all associated treatment records. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => bungalowToDelete && handleDeleteBungalow(bungalowToDelete)}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <Dialog open={showTreatmentDialog} onOpenChange={(open) => {
          setShowTreatmentDialog(open);
          if (!open) setSelectedBungalowId(null);
        }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Record Treatment</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="alkalinity">Alkalinity Reading (ppm)</Label>
                <Input
                  id="alkalinity"
                  type="number"
                  value={alkalinityReading}
                  onChange={(e) => setAlkalinityReading(e.target.value)}
                  placeholder="e.g., 90"
                />
                {alkalinityReading && !isNaN(parseFloat(alkalinityReading)) && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Treatment: {calculateAlkalinityTreatment(parseFloat(alkalinityReading))} cups bicarb
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="calcium">Calcium Reading (ppm)</Label>
                <Input
                  id="calcium"
                  type="number"
                  value={calciumReading}
                  onChange={(e) => setCalciumReading(e.target.value)}
                  placeholder="e.g., 140"
                />
                {calciumReading && !isNaN(parseFloat(calciumReading)) && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Treatment: {calculateCalciumTreatment(parseFloat(calciumReading))} cups calcium
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="notes">Notes (Optional)</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any additional notes..."
                />
              </div>
              <Button onClick={handleAddTreatment} className="w-full">
                Record Treatment
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default WaterBalanced;
