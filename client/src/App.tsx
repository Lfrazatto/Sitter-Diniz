import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import MobileCta from "./components/site/MobileCta";
import ConsentBanner from "./components/site/ConsentBanner";
import { track, trackPageView } from "./lib/analytics";
import { useLocation } from "wouter";

// Rotas secundárias carregam sob demanda para manter a página inicial leve.
const Admin = lazy(() => import("./pages/Admin"));
const Services = lazy(() => import("./pages/Services"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const PaymentReturn = lazy(() => import("./pages/PaymentReturn"));
const MyBookings = lazy(() => import("./pages/MyBookings"));
const Reviews = lazy(() => import("./pages/Reviews"));
const About = lazy(() => import("./pages/About"));
const Neighborhoods = lazy(() => import("./pages/Neighborhoods"));
const Neighborhood = lazy(() => import("./pages/Neighborhood"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Privacy = lazy(() => import("./pages/Legal").then(module => ({ default: module.Privacy })));
const Terms = lazy(() => import("./pages/Legal").then(module => ({ default: module.Terms })));

function Router() {
  return (
    <Suspense fallback={<div className="ds-route-loading" role="status" aria-live="polite">Carregando...</div>}>
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/agendar" component={Home} />
      <Route path="/servicos" component={Services} />
      <Route path="/servicos/:slug" component={ServiceDetail} />
      <Route path="/avaliacoes" component={Reviews} />
      <Route path="/sobre-a-mariana" component={About} />
      <Route path="/bairros" component={Neighborhoods} />
      <Route path="/bairros/:slug" component={Neighborhood} />
      <Route path="/pagamento/retorno" component={PaymentReturn} />
      <Route path="/meus-agendamentos" component={MyBookings} />
      <Route path="/politica-de-privacidade" component={Privacy} />
      <Route path="/termos-de-uso" component={Terms} />
      <Route path="/admin" component={Admin} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
    </Suspense>
  );
}

export default function App() {
  const [location] = useLocation();
  useEffect(() => { trackPageView(location); }, [location]);
  useEffect(() => {
    // Todo link para o WhatsApp conta como contato, sem identificar a pessoa.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as HTMLElement | null)?.closest?.('a[href*="wa.me"]') as HTMLAnchorElement | null;
      if (link) track("whatsapp_click", { source: link.dataset.track || link.closest("section")?.id || "link" });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
          <MobileCta />
          <ConsentBanner />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
