import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import CompanionApp from "@/pages/CompanionApp";
import Home from "@/pages/Home";
import NotFound from "@/pages/NotFound";
import PassportView from "@/pages/PassportView";
import PrintCard from "@/pages/PrintCard";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/app" component={CompanionApp} />
      <Route path="/print/:slug" component={PrintCard} />
      <Route path="/passport/:token" component={PassportView} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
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

export default App;
