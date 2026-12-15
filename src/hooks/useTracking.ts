"use client";

import { useCallback, useEffect, useRef } from "react";
import { ClientEventType } from "@/types/analytics";

/** The analytics session; checkout sends it so the server-side purchase joins the visit. */
export function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  let id = sessionStorage.getItem("_sid");
  if (!id) {
    id = `s-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    sessionStorage.setItem("_sid", id);
  }
  return id;
}

export function useTracking() {
  const track = useCallback(
    (event: ClientEventType, element?: string, metadata?: Record<string, unknown>) => {
      if (typeof window === "undefined") return;
      const payload = {
        sessionId: getSessionId(),
        eventType: event,
        page: window.location.pathname,
        element,
        metadata,
      };
      // Fire-and-forget using sendBeacon for reliability
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/track", JSON.stringify(payload));
      } else {
        fetch("/api/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      }
    },
    []
  );

  return { track };
}

/**
 * One page_view per path the visitor lands on, client-side navigations
 * included. Mounted once, in ClientShell, so every public page counts — it
 * used to be called only by the two shop pages, and the admin's "visitors"
 * and "top pages" were shop traffic alone. Pass null to track nothing (admin).
 */
export function usePageView(pathname: string | null) {
  const last = useRef<string | null>(null);
  const { track } = useTracking();

  useEffect(() => {
    if (!pathname || last.current === pathname) return;
    last.current = pathname;
    track("page_view");
  }, [pathname, track]);
}

// Track scroll depth
export function useScrollDepth() {
  const { track } = useTracking();
  const milestones = useRef<Set<number>>(new Set());

  useEffect(() => {
    const onScroll = () => {
      const scrolled = window.scrollY + window.innerHeight;
      const total = document.body.scrollHeight;
      const pct = Math.round((scrolled / total) * 100);

      for (const milestone of [25, 50, 75, 100]) {
        if (pct >= milestone && !milestones.current.has(milestone)) {
          milestones.current.add(milestone);
          track("scroll_depth", undefined, { depth: milestone });
        }
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [track]);
}
