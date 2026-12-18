import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ConsentProvider } from "@/components/ConsentContext";
import ConsentBanner from "@/components/ConsentBanner";
import AppSplashLoader from "@/components/AppSplashLoader";
import GrocerySaver from "./pages/GrocerySaver";
import RoadmapPage from "./pages/RoadmapPage";
import HowItWorks from "./pages/HowItWorks";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import CookiePolicy from "./pages/CookiePolicy";
import ContactPage from "./pages/ContactPage";
import PrivacyRequestPage from "./pages/PrivacyRequestPage";
import Licences from "./pages/Licences";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <LazyMotion features={domAnimation}>
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ConsentProvider>
            <AppSplashLoader />
            <Toaster />
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<GrocerySaver />} />
                <Route path="/roadmap" element={<RoadmapPage />} />
                <Route path="/how-it-works" element={<HowItWorks />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsOfService />} />
                <Route path="/cookies" element={<CookiePolicy />} />
                <Route path="/contact" element={<ContactPage />} />
                <Route path="/privacy-request" element={<PrivacyRequestPage />} />
                <Route path="/licences" element={<Licences />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
              <ConsentBanner />
            </BrowserRouter>
          </ConsentProvider>
        </TooltipProvider>
      </QueryClientProvider>
    </MotionConfig>
  </LazyMotion>
);

export default App;
