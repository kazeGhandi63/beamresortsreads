import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, TrendingUp, Droplet, TestTube, Activity, AlertTriangle } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell } from "recharts";

type TreatmentStats = {
  totalTreatments: number;
  avgAlkalinityReading: number;
  avgCalciumReading: number;
  totalBicarbUsed: number;
  totalCalciumUsed: number;
  balancedCount: number;
  needsTreatmentCount: number;
};

type TreatmentTrend = {
  date: string;
  alkalinity: number;
  calcium: number;
  bicarbUsed: number;
  calciumUsed: number;
};

const TreatmentDashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState<TreatmentStats | null>(null);
  const [trends, setTrends] = useState<TreatmentTrend[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Fetch all treatments
    const { data: treatments } = await supabase
      .from("treatments")
      .select("*")
      .eq("user_id", user.id)
      .order("treatment_date", { ascending: false });

    if (treatments && treatments.length > 0) {
      // Calculate stats
      const totalBicarbUsed = treatments.reduce((sum, t) => sum + (t.alkalinity_treatment_cups || 0), 0);
      const totalCalciumUsed = treatments.reduce((sum, t) => sum + (t.calcium_treatment_cups || 0), 0);
      const avgAlkalinity = treatments.reduce((sum, t) => sum + (t.alkalinity_reading || 0), 0) / treatments.length;
      const avgCalcium = treatments.reduce((sum, t) => sum + (t.calcium_reading || 0), 0) / treatments.length;
      
      const balancedCount = treatments.filter(t => {
        const alkNeeded = calculateAlkalinityTreatment(t.alkalinity_reading || 0);
        const calcNeeded = calculateCalciumTreatment(t.calcium_reading || 0);
        return alkNeeded === 0 && calcNeeded === 0;
      }).length;

      setStats({
        totalTreatments: treatments.length,
        avgAlkalinityReading: Math.round(avgAlkalinity),
        avgCalciumReading: Math.round(avgCalcium),
        totalBicarbUsed: Math.round(totalBicarbUsed * 10) / 10,
        totalCalciumUsed: Math.round(totalCalciumUsed * 10) / 10,
        balancedCount,
        needsTreatmentCount: treatments.length - balancedCount,
      });

      // Prepare trend data (last 10 treatments)
      const trendData = treatments.slice(0, 10).reverse().map(t => ({
        date: new Date(t.treatment_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        alkalinity: t.alkalinity_reading || 0,
        calcium: t.calcium_reading || 0,
        bicarbUsed: t.alkalinity_treatment_cups || 0,
        calciumUsed: t.calcium_treatment_cups || 0,
      }));

      setTrends(trendData);
    }
    setLoading(false);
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

  const COLORS = ['hsl(var(--chart-1))', 'hsl(var(--chart-2))'];

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="text-3xl font-bold">Treatment Analytics Dashboard</h1>
        </div>

        {!stats ? (
          <Card>
            <CardContent className="pt-6">
              <p className="text-muted-foreground text-center">No treatment data available yet. Start logging treatments to see analytics.</p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Key Metrics */}
            <div className="grid md:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total Treatments</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-primary" />
                    <span className="text-2xl font-bold">{stats.totalTreatments}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Balanced Units</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-600" />
                    <span className="text-2xl font-bold text-green-600">{stats.balancedCount}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Needs Treatment</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-orange-600" />
                    <span className="text-2xl font-bold text-orange-600">{stats.needsTreatmentCount}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Avg Alkalinity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <Droplet className="h-4 w-4 text-blue-600" />
                    <span className="text-2xl font-bold">{stats.avgAlkalinityReading}</span>
                    <span className="text-sm text-muted-foreground">ppm</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Chemical Usage */}
            <div className="grid md:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Droplet className="h-5 w-5 text-blue-600" />
                    Total Chemical Usage
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={[
                      { name: 'Bicarb', cups: stats.totalBicarbUsed },
                      { name: 'Calcium', cups: stats.totalCalciumUsed },
                    ]}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" />
                      <XAxis dataKey="name" stroke="hsl(var(--foreground))" />
                      <YAxis stroke="hsl(var(--foreground))" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Bar dataKey="cups" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Water Balance Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Balanced', value: stats.balancedCount },
                          { name: 'Needs Treatment', value: stats.needsTreatmentCount },
                        ]}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {[0, 1].map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Reading Trends */}
            {trends.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TestTube className="h-5 w-5 text-orange-600" />
                    Water Chemistry Trends (Last 10 Treatments)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" />
                      <XAxis dataKey="date" stroke="hsl(var(--foreground))" />
                      <YAxis stroke="hsl(var(--foreground))" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Legend />
                      <Line type="monotone" dataKey="alkalinity" stroke="hsl(var(--chart-1))" strokeWidth={2} name="Alkalinity (ppm)" />
                      <Line type="monotone" dataKey="calcium" stroke="hsl(var(--chart-2))" strokeWidth={2} name="Calcium (ppm)" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Treatment Usage Trends */}
            {trends.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle>Chemical Treatment Trends</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted))" />
                      <XAxis dataKey="date" stroke="hsl(var(--foreground))" />
                      <YAxis stroke="hsl(var(--foreground))" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }}
                      />
                      <Legend />
                      <Bar dataKey="bicarbUsed" fill="hsl(var(--chart-1))" name="Bicarb (cups)" radius={[8, 8, 0, 0]} />
                      <Bar dataKey="calciumUsed" fill="hsl(var(--chart-2))" name="Calcium (cups)" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            )}

            {/* Recommendations */}
            <Card>
              <CardHeader>
                <CardTitle>Insights & Recommendations</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {stats.avgAlkalinityReading < 80 && (
                  <div className="flex items-start gap-2 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                    <Droplet className="h-5 w-5 text-blue-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-blue-900 dark:text-blue-200">Low Average Alkalinity</p>
                      <p className="text-sm text-blue-700 dark:text-blue-300">Your average alkalinity is {stats.avgAlkalinityReading} ppm. Consider increasing bicarb treatments to reach 80-120 ppm.</p>
                    </div>
                  </div>
                )}
                {stats.avgCalciumReading < 125 && (
                  <div className="flex items-start gap-2 p-3 bg-orange-50 dark:bg-orange-950/20 rounded-lg">
                    <TestTube className="h-5 w-5 text-orange-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-orange-900 dark:text-orange-200">Low Average Calcium</p>
                      <p className="text-sm text-orange-700 dark:text-orange-300">Your average calcium hardness is {stats.avgCalciumReading} ppm. Target range is 125-175 ppm.</p>
                    </div>
                  </div>
                )}
                {stats.balancedCount / stats.totalTreatments > 0.7 && (
                  <div className="flex items-start gap-2 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
                    <TrendingUp className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <p className="font-medium text-green-900 dark:text-green-200">Great Water Balance!</p>
                      <p className="text-sm text-green-700 dark:text-green-300">{Math.round((stats.balancedCount / stats.totalTreatments) * 100)}% of your readings show balanced water chemistry. Keep up the excellent work!</p>
                    </div>
                  </div>
                )}
                <div className="flex items-start gap-2 p-3 bg-muted rounded-lg">
                  <Activity className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Chemical Consumption</p>
                    <p className="text-sm text-muted-foreground">You've used {stats.totalBicarbUsed} cups of bicarb and {stats.totalCalciumUsed} cups of calcium across {stats.totalTreatments} treatments.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
};

export default TreatmentDashboard;
