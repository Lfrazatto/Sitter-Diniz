import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Admin from "./pages/Admin";
import Services from "./pages/Services";
import PaymentReturn from "./pages/PaymentReturn";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/agendar" component={Home} />
      <Route path="/servicos" component={Services} />
      <Route path="/pagamento/retorno" component={PaymentReturn} />
      <Route path="/meus-agendamentos" component={Home} />
      <Route path="/admin" component={Admin} />
      <Route component={Home} />
    </Switch>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
