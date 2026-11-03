import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React, { Suspense, lazy, startTransition, useEffect, useState, type ReactNode } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import { inject } from "@vercel/analytics"
import { redactInviteToken } from "@/lib/analytics";
const queryClient = new QueryClient();
// The policy pages and their Markdown renderer load only when one is opened, not with the home page.
const MarkdownPage = lazy(() => import("./components/MarkdownPage"));
const TermsPage = lazy(() => import("./components/TermsPage"));
const PricingPage = lazy(() => import("./components/PricingPage"));
// So do the other pages (Unsubscribe brings Supabase) and the desktop cursor (it brings framer-motion):
// a phone opening the home page downloads neither.
const NotFound = lazy(() => import("./pages/NotFound"));
const UnsubscribeSuccess = lazy(() => import("./pages/UnsubscribeSuccess"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const FriendInvite = lazy(() => import("./pages/FriendInvite"));
const SmoothCursor = lazy(() => import("@/components/ui/smooth-cursor").then((m) => ({ default: m.SmoothCursor })));

type AppProps = {
  /** Wraps the routes in a router. The browser's by default; the prerender passes a StaticRouter for each path. */
  router?: (routes: ReactNode) => ReactNode;
};

const inBrowser = (routes: ReactNode) => <BrowserRouter>{routes}</BrowserRouter>;

const App = ({ router = inBrowser }: AppProps) => {
  const [enableCursor, setEnableCursor] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const hasFinePointer = window.matchMedia("(pointer: fine)").matches;
    const hasHover = window.matchMedia("(hover: hover)").matches;
    // A transition: an urgent update here would reach a prerendered policy page before its lazy
    // chunk has hydrated, and React would throw that page's HTML away (error #421) and render it again.
    startTransition(() => setEnableCursor(hasFinePointer && hasHover && !prefersReducedMotion));
    
    // Initialize Vercel Analytics
    inject({ beforeSend: redactInviteToken });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        {enableCursor && (
          <Suspense fallback={null}>
            <SmoothCursor />
          </Suspense>
        )}
        <Toaster />

        <Sonner />
        {router(
          <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            <Route path="/unsubscribe-success" element={<UnsubscribeSuccess />} />
            <Route path="/f/:token" element={<FriendInvite />} />
            <Route path="/privacy" element={<MarkdownPage page="privacy" />} />
            <Route path="/community-guidelines" element={<MarkdownPage page="community-guidelines" />} />
            <Route path="/delete-account" element={<MarkdownPage page="delete-account" />} />
            <Route path="/help" element={<MarkdownPage page="help" />} />
            <Route path="/safety" element={<MarkdownPage page="safety" />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/about" element={<MarkdownPage page="about" />} />
            <Route path="/contact" element={<MarkdownPage page="contact" />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/refund-policy" element={<MarkdownPage page="refund-policy" />} />
            <Route path="/shipping" element={<MarkdownPage page="shipping" />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        )}
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
