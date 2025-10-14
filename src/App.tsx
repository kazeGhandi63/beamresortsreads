import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import PoolReads from "./pages/PoolReads";
import BungalowReads from "./pages/BungalowReads";
import ResortReads from "./pages/ResortReads";
import Reports from "./pages/Reports";
import WaterBalanced from "./pages/WaterBalanced";
import BungalowGuidelines from "./pages/BungalowGuidelines";
import WeeklySchedule from "./pages/WeeklySchedule";
import TreatmentDashboard from "./pages/TreatmentDashboard";
import BungalowAnalytics from "./pages/BungalowAnalytics";
import BungalowTDSAnalytics from "./pages/BungalowTDSAnalytics";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/resort/:resortId" element={<ResortReads />} />
        <Route path="/reads/:poolId" element={<PoolReads />} />
        <Route path="/bungalows" element={<BungalowReads />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/water-balanced" element={<WaterBalanced />} />
        <Route path="/bungalow-guidelines" element={<BungalowGuidelines />} />
        <Route path="/weekly-schedule" element={<WeeklySchedule />} />
        <Route path="/treatment-dashboard" element={<TreatmentDashboard />} />
          <Route path="/bungalow-analytics" element={<BungalowAnalytics />} />
          <Route path="/bungalow-tds-analytics" element={<BungalowTDSAnalytics />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
