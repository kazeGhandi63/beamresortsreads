import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Printer, TrendingUp, TrendingDown, AlertCircle } from "lucide-react";

type WeeklyRead = {
  id: string;
  pool_id: string;
  tds: number | null;
  alkalinity: number | null;
  calcium_hardness: number | null;
  saturation_index: number | null;
  created_at: string;
  pools: { name: string };
};

type BungalowAnalysis = {
  poolName: string;
  poolId: string;
  avgTDS: number;
  avgAlkalinity: number;
  avgCalciumHardness: number;
  avgLSI: number;
  tdsIssues: number;
  alkalinityIssues: number;
  calciumIssues: number;
  issueScore: number;
  bicarbRecommendation: string;
  calciumRecommendation: string;
  overallRecommendation: string;
};

const BungalowTDSAnalytics = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [weeklyReads, setWeeklyReads] = useState<WeeklyRead[]>([]);
  const [analysis, setAnalysis] = useState<BungalowAnalysis[]>([]);
  const [selectedBungalows, setSelectedBungalows] = useState<Set<string>>(new Set());

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    fetchWeeklyReads();
  };

  const fetchWeeklyReads = async () => {
    setLoading(true);
    
    const { data, error } = await supabase
      .from("weekly_reads")
      .select(`
        *,
        pools (name)
      `)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    // Filter only bungalow pools
    const bungalowReads = (data || []).filter((read: WeeklyRead) => 
      read.pools.name.toLowerCase().includes('bungalow')
    );

    setWeeklyReads(bungalowReads);
    analyzeData(bungalowReads);
    setLoading(false);
  };

  const analyzeData = (reads: WeeklyRead[]) => {
    const poolGroups: { [key: string]: WeeklyRead[] } = {};
    
    reads.forEach(read => {
      if (!poolGroups[read.pool_id]) {
        poolGroups[read.pool_id] = [];
      }
      poolGroups[read.pool_id].push(read);
    });

    const analysisResults: BungalowAnalysis[] = Object.entries(poolGroups).map(([poolId, poolReads]) => {
      const poolName = poolReads[0]?.pools.name || 'Unknown';
      
      // Take last 4 weeks of reads
      const recentReads = poolReads.slice(0, 4);
      
      // Calculate averages
      const avgTDS = recentReads.reduce((sum, r) => sum + (r.tds || 0), 0) / recentReads.length;
      const avgAlkalinity = recentReads.reduce((sum, r) => sum + (r.alkalinity || 0), 0) / recentReads.length;
      const avgCalciumHardness = recentReads.reduce((sum, r) => sum + (r.calcium_hardness || 0), 0) / recentReads.length;
      const avgLSI = recentReads.reduce((sum, r) => sum + (r.saturation_index || 0), 0) / recentReads.length;
      
      // Count issues
      const tdsIssues = recentReads.filter(r => (r.tds || 0) > 1500).length;
      const alkalinityIssues = recentReads.filter(r => {
        const alk = r.alkalinity || 0;
        return alk < 80 || alk > 120;
      }).length;
      const calciumIssues = recentReads.filter(r => {
        const calc = r.calcium_hardness || 0;
        return calc < 200 || calc > 400;
      }).length;
      
      // Calculate issue score
      const issueScore = (tdsIssues * 3) + (alkalinityIssues * 2) + (calciumIssues * 2);
      
      // Generate recommendations
      let bicarbRecommendation = "No treatment needed";
      let calciumRecommendation = "No treatment needed";
      let overallRecommendation = "Water chemistry is balanced";
      
      if (avgAlkalinity < 80) {
        const deficit = 80 - avgAlkalinity;
        const cupsNeeded = Math.ceil(deficit / 10);
        bicarbRecommendation = `Add ${cupsNeeded} cups of sodium bicarbonate to raise alkalinity`;
        overallRecommendation = "Low alkalinity - add bicarb to stabilize pH";
      } else if (avgAlkalinity > 120) {
        bicarbRecommendation = "Alkalinity too high - consider partial drain/fill";
        overallRecommendation = "High alkalinity - pH will be difficult to control";
      }
      
      if (avgCalciumHardness < 200) {
        const deficit = 200 - avgCalciumHardness;
        const cupsNeeded = Math.ceil(deficit / 25);
        calciumRecommendation = `Add ${cupsNeeded} cups of calcium chloride to raise hardness`;
        if (overallRecommendation === "Water chemistry is balanced") {
          overallRecommendation = "Low calcium hardness - water may be corrosive";
        }
      } else if (avgCalciumHardness > 400) {
        calciumRecommendation = "Calcium hardness too high - consider partial drain/fill";
        if (overallRecommendation === "Water chemistry is balanced") {
          overallRecommendation = "High calcium hardness - scale formation risk";
        }
      }
      
      if (avgTDS > 1500) {
        overallRecommendation = "TDS elevated - plan for drain/fill soon";
      }
      
      if (avgLSI < -0.5) {
        overallRecommendation = "LSI negative - water is corrosive, add calcium and/or bicarb";
      } else if (avgLSI > 0.5) {
        overallRecommendation = "LSI positive - scale forming, consider drain/fill";
      }
      
      return {
        poolName,
        poolId,
        avgTDS: Math.round(avgTDS),
        avgAlkalinity: Math.round(avgAlkalinity),
        avgCalciumHardness: Math.round(avgCalciumHardness),
        avgLSI: Math.round(avgLSI * 100) / 100,
        tdsIssues,
        alkalinityIssues,
        calciumIssues,
        issueScore,
        bicarbRecommendation,
        calciumRecommendation,
        overallRecommendation,
      };
    });

    // Sort by bungalow number (1-20)
    analysisResults.sort((a, b) => {
      const numA = parseInt(a.poolName.match(/\d+/)?.[0] || '0');
      const numB = parseInt(b.poolName.match(/\d+/)?.[0] || '0');
      return numA - numB;
    });
    setAnalysis(analysisResults);
    
    // Select all by default
    const allIds = new Set(analysisResults.map(a => a.poolId));
    setSelectedBungalows(allIds);
  };

  const toggleBungalow = (poolId: string) => {
    const newSelected = new Set(selectedBungalows);
    if (newSelected.has(poolId)) {
      newSelected.delete(poolId);
    } else {
      newSelected.add(poolId);
    }
    setSelectedBungalows(newSelected);
  };

  const toggleAll = () => {
    if (selectedBungalows.size === analysis.length) {
      setSelectedBungalows(new Set());
    } else {
      setSelectedBungalows(new Set(analysis.map(a => a.poolId)));
    }
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const selectedAnalysis = analysis.filter(a => selectedBungalows.has(a.poolId));
    
    if (selectedAnalysis.length === 0) {
      toast({ title: "No Selection", description: "Please select at least one bungalow to print", variant: "destructive" });
      return;
    }

    const totalBungalows = selectedAnalysis.length;
    const highPriorityIssues = selectedAnalysis.filter(a => a.issueScore > 5).length;
    const needsBicarb = selectedAnalysis.filter(a => a.avgAlkalinity < 80).length;
    const needsCalcium = selectedAnalysis.filter(a => a.avgCalciumHardness < 200).length;

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Bungalow TDS Analytics Report</title>
          <style>
            @page { 
              size: letter;
              margin: 0.5in;
            }
            body { 
              font-family: Arial, sans-serif; 
              padding: 10px;
              font-size: 11px;
            }
            h1 { 
              color: #333; 
              border-bottom: 2px solid #333; 
              padding-bottom: 8px;
              font-size: 18px;
              margin: 0 0 10px 0;
            }
            h2 { 
              color: #666; 
              margin-top: 15px;
              font-size: 14px;
            }
            .summary { 
              background: #f5f5f5; 
              padding: 10px; 
              border-radius: 8px; 
              margin: 10px 0;
            }
            .summary-grid { 
              display: grid; 
              grid-template-columns: repeat(4, 1fr); 
              gap: 10px;
            }
            .summary-item { text-align: center; }
            .summary-value { 
              font-size: 20px; 
              font-weight: bold; 
              color: #2563eb;
            }
            .summary-label { 
              font-size: 10px; 
              color: #666; 
              margin-top: 3px;
            }
            table { 
              width: 100%; 
              border-collapse: collapse; 
              margin-top: 10px;
              font-size: 9px;
            }
            th { 
              background: #2563eb; 
              color: white; 
              padding: 6px 4px;
              text-align: left;
              font-size: 9px;
            }
            td { 
              padding: 5px 4px;
              border-bottom: 1px solid #ddd;
            }
            .high-priority { color: #dc2626; font-weight: bold; }
            .medium-priority { color: #ea580c; }
            .low-priority { color: #16a34a; }
            .recommendation { font-size: 8px; color: #666; }
            .guidelines { 
              margin-top: 10px;
              font-size: 9px;
            }
            .guidelines ul { 
              margin: 5px 0;
              padding-left: 20px;
            }
            .guidelines li { margin: 3px 0; }
            @media print {
              button { display: none; }
              body { padding: 0; }
            }
          </style>
        </head>
        <body>
          <h1>Bungalow TDS & Water Chemistry Analytics Report</h1>
          <p><strong>Report Date:</strong> ${new Date().toLocaleDateString()}</p>
          <p><strong>Analysis Period:</strong> Last 4 Weeks</p>
          
          <div class="summary">
            <h2>Summary</h2>
            <div class="summary-grid">
              <div class="summary-item">
                <div class="summary-value">${totalBungalows}</div>
                <div class="summary-label">Total Bungalows</div>
              </div>
              <div class="summary-item">
                <div class="summary-value">${highPriorityIssues}</div>
                <div class="summary-label">High Priority</div>
              </div>
              <div class="summary-item">
                <div class="summary-value">${needsBicarb}</div>
                <div class="summary-label">Need Bicarb</div>
              </div>
              <div class="summary-item">
                <div class="summary-value">${needsCalcium}</div>
                <div class="summary-label">Need Calcium</div>
              </div>
            </div>
          </div>

          <h2>Detailed Analysis</h2>
          <table>
            <thead>
              <tr>
                <th>Priority</th>
                <th>Pool</th>
                <th>Avg TDS</th>
                <th>Avg Alk</th>
                <th>Avg Ca Hard</th>
                <th>Avg LSI</th>
                <th>Bicarb Treatment</th>
                <th>Calcium Treatment</th>
                <th>Overall Recommendation</th>
              </tr>
            </thead>
            <tbody>
              ${selectedAnalysis.map(item => `
                <tr>
                  <td class="${item.issueScore > 5 ? 'high-priority' : item.issueScore > 2 ? 'medium-priority' : 'low-priority'}">
                    ${item.issueScore > 5 ? 'High' : item.issueScore > 2 ? 'Medium' : 'Low'}
                  </td>
                  <td><strong>${item.poolName}</strong></td>
                  <td>${item.avgTDS}</td>
                  <td>${item.avgAlkalinity}</td>
                  <td>${item.avgCalciumHardness}</td>
                  <td>${item.avgLSI}</td>
                  <td class="recommendation">${item.bicarbRecommendation}</td>
                  <td class="recommendation">${item.calciumRecommendation}</td>
                  <td class="recommendation">${item.overallRecommendation}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="guidelines">
            <h2>Treatment Guidelines</h2>
            <ul>
              <li><strong>Alkalinity (80-120 ppm):</strong> Use sodium bicarbonate. 1 cup per 1000 gal raises by ~10 ppm.</li>
              <li><strong>Calcium Hardness (200-400 ppm):</strong> Use calcium chloride. 1 cup per 1000 gal raises by ~25 ppm.</li>
              <li><strong>TDS (<1500 ppm):</strong> When TDS exceeds 1500 ppm, plan drain/fill.</li>
              <li><strong>LSI (-0.3 to +0.3):</strong> Negative = corrosive, Positive = scale forming.</li>
            </ul>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  const getTDSStatus = (tds: number) => {
    if (tds > 1500) return <span className="text-destructive font-semibold">High</span>;
    if (tds > 1200) return <span className="text-orange-500 font-semibold">Elevated</span>;
    return <span className="text-green-600">Good</span>;
  };

  const getAlkalinityStatus = (alk: number) => {
    if (alk < 80) return <span className="text-destructive font-semibold flex items-center gap-1"><TrendingDown className="h-4 w-4" />Low</span>;
    if (alk > 120) return <span className="text-orange-500 font-semibold flex items-center gap-1"><TrendingUp className="h-4 w-4" />High</span>;
    return <span className="text-green-600">Good</span>;
  };

  const getCalciumStatus = (calc: number) => {
    if (calc < 200) return <span className="text-destructive font-semibold flex items-center gap-1"><TrendingDown className="h-4 w-4" />Low</span>;
    if (calc > 400) return <span className="text-orange-500 font-semibold flex items-center gap-1"><TrendingUp className="h-4 w-4" />High</span>;
    return <span className="text-green-600">Good</span>;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background to-accent/20 p-6 flex items-center justify-center">
        <div className="text-xl">Loading analytics...</div>
      </div>
    );
  }

  const totalBungalows = analysis.length;
  const highPriorityIssues = analysis.filter(a => a.issueScore > 5).length;
  const needsBicarb = analysis.filter(a => a.avgAlkalinity < 80).length;
  const needsCalcium = analysis.filter(a => a.avgCalciumHardness < 200).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-accent/20 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>
            <h1 className="text-3xl font-bold">Bungalow TDS & Water Chemistry Analytics</h1>
          </div>
          <Button onClick={handlePrint} disabled={selectedBungalows.size === 0}>
            <Printer className="mr-2 h-4 w-4" />
            Print Selected ({selectedBungalows.size})
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Bungalows</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{totalBungalows}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">High Priority</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-destructive">{highPriorityIssues}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Need Bicarb</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-orange-500">{needsBicarb}</div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium text-muted-foreground">Need Calcium</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-blue-500">{needsCalcium}</div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Detailed Analysis (Last 4 Weeks)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">
                      <Checkbox 
                        checked={selectedBungalows.size === analysis.length}
                        onCheckedChange={toggleAll}
                      />
                    </TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Pool</TableHead>
                    <TableHead>Avg TDS</TableHead>
                    <TableHead>Avg Alkalinity</TableHead>
                    <TableHead>Avg Ca Hardness</TableHead>
                    <TableHead>Avg LSI</TableHead>
                    <TableHead>Bicarb Treatment</TableHead>
                    <TableHead>Calcium Treatment</TableHead>
                    <TableHead>Overall Recommendation</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analysis.map((item) => (
                    <TableRow key={item.poolId}>
                      <TableCell>
                        <Checkbox 
                          checked={selectedBungalows.has(item.poolId)}
                          onCheckedChange={() => toggleBungalow(item.poolId)}
                        />
                      </TableCell>
                      <TableCell>
                        {item.issueScore > 5 ? (
                          <span className="flex items-center gap-1 text-destructive font-semibold">
                            <AlertCircle className="h-4 w-4" />
                            High
                          </span>
                        ) : item.issueScore > 2 ? (
                          <span className="text-orange-500 font-semibold">Medium</span>
                        ) : (
                          <span className="text-green-600">Low</span>
                        )}
                      </TableCell>
                      <TableCell className="font-semibold">{item.poolName}</TableCell>
                      <TableCell>{getTDSStatus(item.avgTDS)} ({item.avgTDS})</TableCell>
                      <TableCell>{getAlkalinityStatus(item.avgAlkalinity)} ({item.avgAlkalinity})</TableCell>
                      <TableCell>{getCalciumStatus(item.avgCalciumHardness)} ({item.avgCalciumHardness})</TableCell>
                      <TableCell>{item.avgLSI}</TableCell>
                      <TableCell className="text-sm">{item.bicarbRecommendation}</TableCell>
                      <TableCell className="text-sm">{item.calciumRecommendation}</TableCell>
                      <TableCell className="text-sm">{item.overallRecommendation}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Treatment Guidelines</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <strong>Alkalinity (Target: 80-120 ppm):</strong>
              <p className="text-sm text-muted-foreground">Use sodium bicarbonate (baking soda). Add 1 cup per 1000 gallons to raise alkalinity by approximately 10 ppm. Low alkalinity causes pH instability.</p>
            </div>
            <div>
              <strong>Calcium Hardness (Target: 200-400 ppm):</strong>
              <p className="text-sm text-muted-foreground">Use calcium chloride. Add 1 cup per 1000 gallons to raise hardness by approximately 25 ppm. Low calcium makes water corrosive to surfaces and equipment.</p>
            </div>
            <div>
              <strong>TDS (Target: below 1500 ppm):</strong>
              <p className="text-sm text-muted-foreground">Total Dissolved Solids cannot be lowered with chemicals. When TDS exceeds 1500 ppm, plan for a partial or full drain and refill.</p>
            </div>
            <div>
              <strong>LSI (Target: -0.3 to +0.3):</strong>
              <p className="text-sm text-muted-foreground">Langelier Saturation Index indicates water balance. Negative LSI means water is corrosive (add calcium/alkalinity). Positive LSI means scale-forming (consider drain/fill or lower pH).</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default BungalowTDSAnalytics;
