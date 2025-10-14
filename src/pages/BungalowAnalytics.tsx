import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertCircle, TrendingUp, Droplets, TestTube, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";

type BungalowAnalysis = {
  bungalowName: string;
  totalReads: number;
  chlorineOutOfRange: number;
  phOutOfRange: number;
  totalChlorineFeedingMinutes: number;
  totalAcidFeedingMinutes: number;
  avgChlorine: number;
  avgPh: number;
  issueScore: number;
};

const BungalowAnalytics = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState<BungalowAnalysis[]>([]);
  const [totalChlorine, setTotalChlorine] = useState(0);
  const [totalAcid, setTotalAcid] = useState(0);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      navigate("/auth");
      return;
    }
    fetchAnalytics();
  };

  const getChlorineFeedingMinutes = (chlorine: number | null): number => {
    if (!chlorine) return 0;
    if (chlorine >= 1.0 && chlorine <= 2.0) return 20;
    if (chlorine >= 2.2 && chlorine <= 3.0) return 15;
    if (chlorine >= 3.2 && chlorine <= 4.0) return 10;
    return 0;
  };

  const getAcidFeedingMinutes = (ph: number | null): number => {
    if (!ph) return 0;
    if (ph >= 7.8) return 1;
    return 0;
  };

  const isChlorineOutOfRange = (chlorine: number | null): boolean => {
    if (!chlorine) return false;
    return chlorine < 2.0 || chlorine > 5.0;
  };

  const isPhOutOfRange = (ph: number | null): boolean => {
    if (!ph) return false;
    return ph < 7.0 || ph > 7.8;
  };

  const fetchAnalytics = async () => {
    setLoading(true);
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Fetch all 4 weeks of rolling daily reads
    const { data: rollingReads, error } = await supabase
      .from("rolling_daily_reads")
      .select("*")
      .eq("user_id", user.id);

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    // Fetch pool names
    const { data: pools, error: poolsError } = await supabase
      .from("pools")
      .select("id, name, pool_type")
      .ilike("name", "%bungalow%");

    if (poolsError) {
      toast({ title: "Error", description: poolsError.message, variant: "destructive" });
      setLoading(false);
      return;
    }

    // Create pool map for quick lookup
    const poolMap = new Map(pools?.map(p => [p.id, p.name]) || []);
    
    // Filter reads for bungalow pools only
    const bungalowReads = rollingReads?.filter(read => {
      const poolName = poolMap.get(read.pool_id);
      return poolName?.toLowerCase().includes('bungalow');
    });

    // Group by bungalow and analyze
    const bungalowMap = new Map<string, {
      name: string;
      reads: any[];
    }>();

    bungalowReads?.forEach((read) => {
      const poolName = poolMap.get(read.pool_id) || "Unknown";
      if (!bungalowMap.has(poolName)) {
        bungalowMap.set(poolName, { name: poolName, reads: [] });
      }
      bungalowMap.get(poolName)?.reads.push(read);
    });

    // Calculate analytics for each bungalow
    const analyticsData: BungalowAnalysis[] = [];
    let totalChlorineMin = 0;
    let totalAcidMin = 0;

    bungalowMap.forEach((bungalow) => {
      const reads = bungalow.reads;
      let chlorineOutOfRange = 0;
      let phOutOfRange = 0;
      let totalChlorineFeedingMinutes = 0;
      let totalAcidFeedingMinutes = 0;
      let totalChlorine = 0;
      let totalPh = 0;
      let validChlorineReads = 0;
      let validPhReads = 0;

      reads.forEach((read) => {
        if (read.chlorine !== null) {
          totalChlorine += read.chlorine;
          validChlorineReads++;
          if (isChlorineOutOfRange(read.chlorine)) chlorineOutOfRange++;
          const feedingTime = getChlorineFeedingMinutes(read.chlorine);
          totalChlorineFeedingMinutes += feedingTime;
          totalChlorineMin += feedingTime;
        }
        if (read.ph !== null) {
          totalPh += read.ph;
          validPhReads++;
          if (isPhOutOfRange(read.ph)) phOutOfRange++;
          const feedingTime = getAcidFeedingMinutes(read.ph);
          totalAcidFeedingMinutes += feedingTime;
          totalAcidMin += feedingTime;
        }
      });

      const issueScore = chlorineOutOfRange + phOutOfRange;

      analyticsData.push({
        bungalowName: bungalow.name,
        totalReads: reads.length,
        chlorineOutOfRange,
        phOutOfRange,
        totalChlorineFeedingMinutes,
        totalAcidFeedingMinutes,
        avgChlorine: validChlorineReads > 0 ? totalChlorine / validChlorineReads : 0,
        avgPh: validPhReads > 0 ? totalPh / validPhReads : 0,
        issueScore,
      });
    });

    // Sort by bungalow number (1-20)
    analyticsData.sort((a, b) => {
      const numA = parseInt(a.bungalowName.match(/\d+/)?.[0] || '0');
      const numB = parseInt(b.bungalowName.match(/\d+/)?.[0] || '0');
      return numA - numB;
    });

    setAnalysis(analyticsData);
    setTotalChlorine(totalChlorineMin);
    setTotalAcid(totalAcidMin);
    setLoading(false);
  };

  const getRecommendation = (bungalow: BungalowAnalysis): string => {
    const recommendations: string[] = [];

    if (bungalow.chlorineOutOfRange > 0) {
      if (bungalow.avgChlorine < 2.0) {
        recommendations.push("Increase chlorine feeder runtime");
      } else if (bungalow.avgChlorine > 5.0) {
        recommendations.push("Reduce chlorine feeder runtime or check for overdosing");
      }
    }

    if (bungalow.phOutOfRange > 0) {
      if (bungalow.avgPh > 7.8) {
        recommendations.push("Increase acid feeding frequency");
      } else if (bungalow.avgPh < 7.0) {
        recommendations.push("Reduce acid feeding or check alkalinity levels");
      }
    }

    if (bungalow.issueScore === 0) {
      recommendations.push("Excellent - maintain current chemical feeding schedule");
    }

    if (bungalow.issueScore > 10) {
      recommendations.push("HIGH PRIORITY: Review equipment and feeding systems");
    }

    return recommendations.join(". ");
  };

  const getSeverityBadge = (issueScore: number) => {
    if (issueScore === 0) return <Badge variant="default" className="bg-green-600">Excellent</Badge>;
    if (issueScore <= 5) return <Badge variant="default" className="bg-yellow-600">Minor Issues</Badge>;
    if (issueScore <= 10) return <Badge variant="default" className="bg-orange-600">Moderate Issues</Badge>;
    return <Badge variant="destructive">High Priority</Badge>;
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) return <div className="min-h-screen bg-background p-4">Loading analytics...</div>;

  return (
    <div className="min-h-screen bg-background p-4">
      <style>
        {`
          @media print {
            .no-print { display: none !important; }
            .print-full-width { width: 100% !important; max-width: none !important; }
            body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
          }
        `}
      </style>
      
      <div className="max-w-7xl mx-auto space-y-6 print-full-width">
        <div className="flex justify-between items-center no-print">
          <Button variant="outline" onClick={() => navigate("/")}>
            ← Back
          </Button>
          <h1 className="text-3xl font-bold">Bungalow Analytics Report</h1>
          <Button onClick={handlePrint}>
            <Printer className="mr-2 h-4 w-4" />
            Print Report
          </Button>
        </div>

        <div className="print:block hidden mb-4">
          <h1 className="text-3xl font-bold text-center">Bungalow Analytics Report - 4 Week Analysis</h1>
          <p className="text-center text-muted-foreground">Generated: {new Date().toLocaleDateString()}</p>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Bungalows Analyzed</CardTitle>
              <AlertCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{analysis.length}</div>
              <p className="text-xs text-muted-foreground">4 weeks of data</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Chlorine Feeding Time</CardTitle>
              <Droplets className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalChlorine} minutes</div>
              <p className="text-xs text-muted-foreground">≈ {(totalChlorine / 60).toFixed(1)} hours total</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Acid Feeding Time</CardTitle>
              <TestTube className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{totalAcid} minutes</div>
              <p className="text-xs text-muted-foreground">≈ {(totalAcid / 60).toFixed(1)} hours total</p>
            </CardContent>
          </Card>
        </div>

        {/* Detailed Analysis Table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Bungalow Performance Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bungalow</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Total Reads</TableHead>
                    <TableHead>Chlorine Issues</TableHead>
                    <TableHead>pH Issues</TableHead>
                    <TableHead>Chlorine Fed</TableHead>
                    <TableHead>Acid Fed</TableHead>
                    <TableHead>Avg Chlorine</TableHead>
                    <TableHead>Avg pH</TableHead>
                    <TableHead className="min-w-[300px]">Recommendations</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {analysis.map((bungalow) => (
                    <TableRow key={bungalow.bungalowName}>
                      <TableCell className="font-medium">{bungalow.bungalowName}</TableCell>
                      <TableCell>{getSeverityBadge(bungalow.issueScore)}</TableCell>
                      <TableCell>{bungalow.totalReads}</TableCell>
                      <TableCell className={bungalow.chlorineOutOfRange > 0 ? "text-orange-600 font-semibold" : ""}>
                        {bungalow.chlorineOutOfRange}
                      </TableCell>
                      <TableCell className={bungalow.phOutOfRange > 0 ? "text-orange-600 font-semibold" : ""}>
                        {bungalow.phOutOfRange}
                      </TableCell>
                      <TableCell>{bungalow.totalChlorineFeedingMinutes} min</TableCell>
                      <TableCell>{bungalow.totalAcidFeedingMinutes} min</TableCell>
                      <TableCell>{bungalow.avgChlorine.toFixed(2)}</TableCell>
                      <TableCell>{bungalow.avgPh.toFixed(2)}</TableCell>
                      <TableCell className="text-sm">{getRecommendation(bungalow)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {/* Overall Recommendations */}
        <Card>
          <CardHeader>
            <CardTitle>Overall Recommendations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-orange-600 mt-0.5" />
                <div>
                  <p className="font-semibold">High Priority Bungalows:</p>
                  <p className="text-sm text-muted-foreground">
                    {analysis.filter(b => b.issueScore > 10).map(b => b.bungalowName).join(", ") || "None"}
                  </p>
                </div>
              </div>
              
              <div className="flex items-start gap-2">
                <Droplets className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <p className="font-semibold">Chemical Usage Optimization:</p>
                  <p className="text-sm text-muted-foreground">
                    Total chemical feeding time: {((totalChlorine + totalAcid) / 60).toFixed(1)} hours over 4 weeks. 
                    Consider implementing automated chemical feeders for bungalows with consistent high usage.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <TrendingUp className="h-5 w-5 text-green-600 mt-0.5" />
                <div>
                  <p className="font-semibold">Best Performing Bungalows:</p>
                  <p className="text-sm text-muted-foreground">
                    {analysis.filter(b => b.issueScore === 0).map(b => b.bungalowName).join(", ") || "None yet - keep optimizing!"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <TestTube className="h-5 w-5 text-purple-600 mt-0.5" />
                <div>
                  <p className="font-semibold">Preventive Maintenance:</p>
                  <p className="text-sm text-muted-foreground">
                    For bungalows with frequent pH issues, check alkalinity levels and ensure proper water circulation. 
                    For chlorine issues, verify feeder equipment is functioning correctly and adjust dosing schedules.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default BungalowAnalytics;
