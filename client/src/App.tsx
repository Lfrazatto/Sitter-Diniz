import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import MobileCta from "./components/site/MobileCta";

// Rotas secundárias carregam sob demanda para manter a página inicial leve.
const Admin = lazy(() => import("./pages/Admin"));
const Services = lazy(() => import("./pages/Services"));
const ServiceDetail = lazy(() => import("./pages/ServiceDetail"));
const PaymentReturn = lazy(() => import("./pages/PaymentReturn"));
const MyBookings = lazy(() => import("./pages/MyBookings"));
const Reviews = lazy(() => import("./pages/Reviews"));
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
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
          <MobileCta />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
