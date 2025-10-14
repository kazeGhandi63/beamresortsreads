import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Printer } from "lucide-react";

const BungalowGuidelines = () => {
  const navigate = useNavigate();

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex justify-between items-center print:hidden">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => navigate("/water-balanced")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-3xl font-bold">Water Maintenance Guidelines</h1>
          </div>
          <Button onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print
          </Button>
        </div>

        <div className="hidden print:block text-center mb-6">
          <h1 className="text-2xl font-bold">Polynesian Bungalows - Water Maintenance Guidelines</h1>
          <p className="text-sm text-muted-foreground">Orlando, Florida</p>
        </div>

        <Card className="print:shadow-none print:border-2">
          <CardHeader>
            <CardTitle>Optimal Water Parameters for 500-Gallon Bungalows</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Target Ranges (Year-Round)</h3>
              
              <div className="grid md:grid-cols-2 gap-4">
                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">pH Level</div>
                  <div className="text-2xl font-bold">7.4 - 7.6</div>
                  <p className="text-sm text-muted-foreground">Optimal for comfort and chemical efficiency</p>
                </div>

                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">Free Chlorine</div>
                  <div className="text-2xl font-bold">3.0 - 5.0 ppm</div>
                  <p className="text-sm text-muted-foreground">Maintains proper sanitization</p>
                </div>

                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">Total Alkalinity</div>
                  <div className="text-2xl font-bold">80 - 120 ppm</div>
                  <p className="text-sm text-muted-foreground">Stabilizes pH levels</p>
                </div>

                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">Calcium Hardness</div>
                  <div className="text-2xl font-bold">200 - 250 ppm</div>
                  <p className="text-sm text-muted-foreground">Prevents surface damage</p>
                </div>

                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">ORP (Oxidation-Reduction Potential)</div>
                  <div className="text-2xl font-bold">650 - 750 mV</div>
                  <p className="text-sm text-muted-foreground">Ideal setpoint for 500 gallons</p>
                </div>

                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">Water Temperature</div>
                  <div className="text-2xl font-bold">78 - 82°F</div>
                  <p className="text-sm text-muted-foreground">Comfortable year-round</p>
                </div>

                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">Total Dissolved Solids (TDS)</div>
                  <div className="text-2xl font-bold">500 - 1500 ppm</div>
                  <p className="text-sm text-muted-foreground">Monitor weekly</p>
                </div>

                <div className="border rounded-lg p-4 space-y-2">
                  <div className="font-semibold text-primary">Cyanuric Acid (CYA)</div>
                  <div className="text-2xl font-bold">30 - 50 ppm</div>
                  <p className="text-sm text-muted-foreground">Protects chlorine from UV</p>
                </div>
              </div>
            </div>

            <div className="space-y-4 print:page-break-before-always">
              <h3 className="text-lg font-semibold">Orlando Climate Considerations</h3>
              
              <div className="space-y-3 text-sm">
                <div className="border-l-4 border-primary pl-4">
                  <p className="font-semibold">High UV Exposure</p>
                  <p className="text-muted-foreground">Orlando receives intense year-round sun. Maintain CYA at 30-50 ppm to protect chlorine from rapid degradation.</p>
                </div>

                <div className="border-l-4 border-primary pl-4">
                  <p className="font-semibold">Humidity & Evaporation</p>
                  <p className="text-muted-foreground">High humidity reduces evaporation but increases potential for algae growth. Monitor chlorine levels closely.</p>
                </div>

                <div className="border-l-4 border-primary pl-4">
                  <p className="font-semibold">Rainfall Impact</p>
                  <p className="text-muted-foreground">Afternoon thunderstorms common May-September. Test and adjust chemistry after heavy rain as it dilutes chemicals.</p>
                </div>

                <div className="border-l-4 border-primary pl-4">
                  <p className="font-semibold">Temperature Stability</p>
                  <p className="text-muted-foreground">Year-round warm weather (avg 73°F) allows consistent heating. Maintain 78-82°F for optimal comfort.</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold">ORP Setpoint Guidelines for 500 Gallons</h3>
              
              <div className="bg-muted p-4 rounded-lg space-y-2">
                <p className="font-semibold">Recommended ORP Setpoint: 700 mV</p>
                <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                  <li><strong>Below 650 mV:</strong> Insufficient sanitization - increase chlorine</li>
                  <li><strong>650-700 mV:</strong> Acceptable range - monitor closely</li>
                  <li><strong>700-750 mV:</strong> Optimal range - excellent water quality</li>
                  <li><strong>Above 750 mV:</strong> May indicate over-chlorination</li>
                </ul>
              </div>
            </div>

            <div className="space-y-4 print:page-break-before-always">
              <h3 className="text-lg font-semibold">Treatment Schedule</h3>
              
              <div className="border rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="text-left p-3 font-semibold">Task</th>
                      <th className="text-left p-3 font-semibold">Frequency</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <td className="p-3">Test pH, Chlorine, Temperature</td>
                      <td className="p-3 font-semibold">Daily</td>
                    </tr>
                    <tr>
                      <td className="p-3">Monitor ORP reading</td>
                      <td className="p-3 font-semibold">Daily</td>
                    </tr>
                    <tr>
                      <td className="p-3">Test Alkalinity & Calcium</td>
                      <td className="p-3 font-semibold">Weekly</td>
                    </tr>
                    <tr>
                      <td className="p-3">Test TDS</td>
                      <td className="p-3 font-semibold">Weekly</td>
                    </tr>
                    <tr>
                      <td className="p-3">Test Cyanuric Acid (CYA)</td>
                      <td className="p-3 font-semibold">Monthly</td>
                    </tr>
                    <tr>
                      <td className="p-3">Shock Treatment</td>
                      <td className="p-3 font-semibold">As Needed</td>
                    </tr>
                    <tr>
                      <td className="p-3">Filter Cleaning</td>
                      <td className="p-3 font-semibold">Monthly</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Treatment Dosages (500 Gallons)</h3>
              
              <div className="space-y-3">
                <div className="border rounded-lg p-3">
                  <p className="font-semibold">Sodium Bicarbonate (Alkalinity)</p>
                  <p className="text-sm text-muted-foreground">1 cup raises alkalinity by approximately 10 ppm</p>
                </div>

                <div className="border rounded-lg p-3">
                  <p className="font-semibold">Calcium Chloride (Hardness)</p>
                  <p className="text-sm text-muted-foreground">1 cup raises calcium hardness by approximately 20 ppm</p>
                </div>

                <div className="border rounded-lg p-3">
                  <p className="font-semibold">Liquid Chlorine (Sanitizer)</p>
                  <p className="text-sm text-muted-foreground">4 oz raises chlorine by approximately 1 ppm</p>
                </div>

                <div className="border rounded-lg p-3">
                  <p className="font-semibold">Muriatic Acid (pH Down)</p>
                  <p className="text-sm text-muted-foreground">1 oz lowers pH by approximately 0.1 units</p>
                </div>
              </div>
            </div>

            <div className="bg-yellow-50 dark:bg-yellow-900/20 border-2 border-yellow-500 rounded-lg p-4 print:border-black">
              <p className="font-semibold text-yellow-900 dark:text-yellow-100 mb-2">⚠️ Safety Notes</p>
              <ul className="text-sm text-yellow-800 dark:text-yellow-200 space-y-1 list-disc list-inside">
                <li>Never mix chemicals together before adding to water</li>
                <li>Always add chemicals to water, not water to chemicals</li>
                <li>Wait 15 minutes between adding different chemicals</li>
                <li>Store chemicals in cool, dry location away from sunlight</li>
                <li>Wear protective equipment when handling pool chemicals</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default BungalowGuidelines;
