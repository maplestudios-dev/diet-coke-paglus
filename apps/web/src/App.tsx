import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import WelcomePage from "./pages/Welcome.tsx";
import Feed from "./pages/app/Feed.tsx";
import Leaderboard from "./pages/app/Leaderboard.tsx";
import Scan from "./pages/app/Scan.tsx";
import Profile from "./pages/app/Profile.tsx";
import SettingsPage from "./pages/app/Settings.tsx";
import Import from "./pages/app/Import.tsx";
import { DeviceIdentityProvider } from "@/hooks/useDeviceIdentity";
import { ConsentBanner } from "@/components/ConsentBanner";

const queryClient = new QueryClient();

const App = () => {
  // Consent gates fingerprinting — banner shows before DeviceIdentityProvider initialises
  const [consented, setConsented] = useState(
    () => !!localStorage.getItem("fc_consent")
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {/* Consent banner is shown BEFORE identity provider starts collecting signals */}
        {!consented && <ConsentBanner onAccept={() => setConsented(true)} />}
        {consented && (
          <DeviceIdentityProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/welcome" element={<WelcomePage />} />
                <Route path="/feed" element={<Feed />} />
                <Route path="/leaderboard" element={<Leaderboard />} />
                <Route path="/scan" element={<Scan />} />
                <Route path="/import" element={<Import />} />
                <Route path="/u/:handle" element={<Profile />} />
                <Route path="/settings" element={<SettingsPage />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </TooltipProvider>
          </DeviceIdentityProvider>
        )}
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
