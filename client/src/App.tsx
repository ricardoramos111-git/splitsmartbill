import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { OfflineBanner, UpdatePrompt } from "@/components/PWAPrompts";
import NotFound from "@/pages/not-found";
import HomePage from "@/pages/HomePage";
import ReceiptPage from "@/pages/ReceiptPage";
import AddGuestsPage from "@/pages/AddGuestsPage";
import JoinReceiptPage from "@/pages/JoinReceiptPage";
import HistoryPage from "@/pages/HistoryPage";
import FriendGroupsPage from "@/pages/FriendGroupsPage";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/history" component={HistoryPage} />
      <Route path="/groups" component={FriendGroupsPage} />
      <Route path="/receipt/:id/join" component={JoinReceiptPage} />
      <Route path="/receipt/:id/guests" component={AddGuestsPage} />
      <Route path="/receipt/:id" component={ReceiptPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <OfflineBanner />
        <UpdatePrompt />
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
