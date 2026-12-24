import { lazy, Suspense } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Layout } from "@/components/Layout";
import { useVisitCounter } from "@/hooks/useVisitCounter";

import Home from "@/pages/home";
import Anime from "@/pages/anime";
import Series from "@/pages/series";
import Favorites from "@/pages/favorites";
import NotFound from "@/pages/not-found";

// Lazy-load heavy routes so Recharts & watchlist-details.json stay out of the main bundle
const Stats = lazy(() => import("@/pages/stats"));
const MediaDetail = lazy(() => import("@/pages/media-detail"));

function RouteFallback() {
  return (
    <div className="container mx-auto px-4 py-14 space-y-6 animate-pulse">
      <div className="h-10 w-64 rounded-lg bg-muted/60" />
      <div className="h-44 w-full rounded-2xl bg-muted/40" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="h-28 rounded-xl bg-muted/40" />
        <div className="h-28 rounded-xl bg-muted/40" />
        <div className="h-28 rounded-xl bg-muted/40" />
        <div className="h-28 rounded-xl bg-muted/40" />
      </div>
    </div>
  );
}

function Router() {
  return (
    <Layout>
      <Suspense fallback={<RouteFallback />}>
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/anime" component={Anime} />
          <Route path="/series" component={Series} />
          <Route path="/favorites" component={Favorites} />
          <Route path="/stats" component={Stats} />
          <Route path="/media/:id" component={MediaDetail} />
          <Route component={NotFound} />
        </Switch>
      </Suspense>
    </Layout>
  );
}

function App() {
  // Track website visits globally (increments once per session)
  useVisitCounter();

  return (
    <ThemeProvider defaultTheme="dark" storageKey="vault-theme">
      <TooltipProvider>
        <WouterRouter>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
