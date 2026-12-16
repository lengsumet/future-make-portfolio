/** Events a browser may report through /api/track. */
export const CLIENT_EVENT_TYPES = [
  "page_view",
  "page_exit",
  "skill_hover",
  "timeline_view",
  "contact_click",
  "resume_download",
  "product_view",
  "demo_click",
  "checkout_start",
  "scroll_depth",
  "cta_click",
] as const;

export type ClientEventType = (typeof CLIENT_EVENT_TYPES)[number];

/**
 * purchase_complete is written only by the server when an order is created:
 * accepted from a browser, anyone could inflate the conversion figures.
 */
export type AnalyticsEventType = ClientEventType | "purchase_complete";

export interface AnalyticsEvent {
  id: string;
  sessionId: string;
  eventType: AnalyticsEventType;
  page: string;
  element?: string;
  metadata?: Record<string, unknown>;
  userAgent?: string;
  createdAt: string;
}

export interface PageStat {
  page: string;
  views: number;
}

/** One Bangkok day (YYYY-MM-DD). */
export interface DailyView {
  date: string;
  views: number;
}

/** What GET /api/admin/analytics sends, for the window in `range`. */
export interface AnalyticsSummary {
  range: "7d" | "30d" | "90d";
  totalVisitors: number;
  totalPageViews: number;
  /** Percent of product views that became a purchase, 2 decimals. */
  conversionRate: number;
  topPages: PageStat[];
  dailyViews: DailyView[];
  shopFunnel: {
    productViews: number;
    checkoutStarts: number;
    purchases: number;
  };
  locations: {
    /** ISO 3166-1 alpha-2, e.g. "TH". */
    countries: { country: string; views: number; visitors: number }[];
    cities: { country: string; region: string | null; city: string; views: number; visitors: number }[];
    /** Page views in the window with no location (before it was collected, or local). */
    unknownViews: number;
  };
  recentVisits: { page: string; country: string | null; city: string | null; sessionId: string; createdAt: string }[];
}
