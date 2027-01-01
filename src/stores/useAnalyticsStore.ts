import { create } from 'zustand';
import type { ClickEvent } from '../types';
import { getAuthToken, checkAccess, onSessionChange, sessionGuard } from './useAuthStore';
import { useLinkStore } from './useLinkStore';

export interface DayMetric {
  day: string;
  dateStr: string;
  clicks: number;
  scans: number;
}

export interface ReferrerMetric {
  referrer: ClickEvent['referrer'];
  count: number;
  percentage: number;
  colorClass: string;
}

export interface OsMetric {
  android: number;
  ios: number;
  desktop: number;
  total: number;
  androidPct: number;
  iosPct: number;
}

interface AnalyticsStoreState {
  events: ClickEvent[];
  isLoading: boolean;
  status: 'idle' | 'ready' | 'failed';

  // Actions
  initializeAnalytics: () => Promise<void>;
  recordEvent: (eventData: {
    linkId: string;
    referrer?: ClickEvent['referrer'];
    os?: ClickEvent['os'];
    isQrScan?: boolean;
  }) => Promise<ClickEvent>;
  recordClick: (linkId: string, referrer?: ClickEvent['referrer'], os?: ClickEvent['os']) => Promise<ClickEvent>;
  recordScan: (linkId: string, referrer?: ClickEvent['referrer'], os?: ClickEvent['os']) => Promise<ClickEvent>;
  clearEvents: () => Promise<void>;

  // Metric Selectors / Calculators
  getDailyStats: (daysCount?: number) => DayMetric[];
  getReferrerBreakdown: () => ReferrerMetric[];
  getOsBreakdown: () => OsMetric;
  getTotalMetrics: () => { totalClicks: number; totalScans: number; totalAll: number };
}

// Data awal kosong: statistik murni hanya merekam kunjungan riil
export function generateSeedEvents(): ClickEvent[] {
  return [];
}

export const INITIAL_EVENTS: ClickEvent[] = [];

export const useAnalyticsStore = create<AnalyticsStoreState>((set, get) => ({
  events: [],
  isLoading: false,
  status: 'idle',

  initializeAnalytics: async () => {
    if (get().isLoading) return;
    const current = sessionGuard();
    set({ isLoading: true });
    try {
      const token = getAuthToken();
      const res = await fetch('/api/events', {
        cache: 'no-store', signal: AbortSignal.timeout(10000), headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      if (!checkAccess(res, current)) return;
      const body = res.ok ? await res.json() : null;
      if (!body?.success || !Array.isArray(body.data)) throw new Error();
      if (current()) set({ events: body.data, status: 'ready' });
    } catch {
      if (current()) set({ status: 'failed' });
    } finally {
      if (current()) set({ isLoading: false });
    }
  },

  recordEvent: async ({ linkId, referrer = 'Browser Langsung', os = 'Android', isQrScan = false }) => {
    const newEvent: ClickEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      linkId,
      timestamp: new Date().toISOString(),
      referrer,
      os,
      isQrScan,
    };

    const updated = [...get().events, newEvent];
    set({ events: updated });

    // Sinkronisasi ke link clicks/scans di useLinkStore
    const linkStore = useLinkStore.getState();
    if (isQrScan) {
      await linkStore.incrementScans(linkId);
    } else {
      await linkStore.incrementClicks(linkId);
    }

    return newEvent;
  },

  recordClick: async (linkId, referrer = 'Browser Langsung', os = 'Android') => {
    return get().recordEvent({ linkId, referrer, os, isQrScan: false });
  },

  recordScan: async (linkId, referrer = 'WhatsApp', os = 'Android') => {
    return get().recordEvent({ linkId, referrer, os, isQrScan: true });
  },

  clearEvents: async () => {
    set({ events: [] });
  },

  getDailyStats: (daysCount = 7): DayMetric[] => {
    const events = get().events;
    const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
    const result: DayMetric[] = [];
    // Hari WIB berganti pada 17.00 UTC, terlepas dari zona waktu perangkat.
    const hourMs = 60 * 60 * 1000;
    const dayMs = 24 * hourMs;
    const wibDay = (timeMs: number) => Math.floor((timeMs + 7 * hourMs) / dayMs);
    const firstDay = wibDay(Date.now()) - daysCount + 1;

    for (let i = 0; i < daysCount; i++) {
      const date = new Date((firstDay + i) * dayMs);
      result.push({
        day: dayNames[date.getUTCDay()],
        dateStr: date.toISOString().slice(0, 10),
        clicks: 0,
        scans: 0,
      });
    }

    for (const ev of events) {
      const day = result[wibDay(Date.parse(ev.timestamp)) - firstDay];
      if (!day) continue;
      if (ev.isQrScan) day.scans++;
      else day.clicks++;
    }

    return result;
  },

  getReferrerBreakdown: (): ReferrerMetric[] => {
    const events = get().events;
    const total = events.length || 1;

    const countMap: Record<ClickEvent['referrer'], number> = {
      WhatsApp: 0,
      Instagram: 0,
      TikTok: 0,
      'Browser Langsung': 0,
    };

    for (const ev of events) {
      if (ev.referrer in countMap) {
        countMap[ev.referrer]++;
      } else {
        countMap['Browser Langsung']++;
      }
    }

    const configs: { referrer: ClickEvent['referrer']; colorClass: string }[] = [
      { referrer: 'WhatsApp', colorClass: 'bg-snip-success' },
      { referrer: 'Instagram', colorClass: 'bg-snip-danger' },
      { referrer: 'TikTok', colorClass: 'bg-snip-ink' },
      { referrer: 'Browser Langsung', colorClass: 'bg-snip-accent' },
    ];

    return configs.map(c => {
      const count = countMap[c.referrer];
      const percentage = Math.round((count / total) * 100);
      return {
        referrer: c.referrer,
        count,
        percentage,
        colorClass: c.colorClass,
      };
    });
  },

  getOsBreakdown: (): OsMetric => {
    const events = get().events;
    let android = 0;
    let ios = 0;
    let desktop = 0;

    for (const ev of events) {
      if (ev.os === 'Android') android++;
      else if (ev.os === 'iOS') ios++;
      else desktop++;
    }

    const total = android + ios + desktop || 1;
    const androidPct = Math.round((android / total) * 100);
    const iosPct = Math.round((ios / total) * 100);

    return {
      android,
      ios,
      desktop,
      total,
      androidPct,
      iosPct,
    };
  },

  getTotalMetrics: () => {
    const events = get().events;
    let clicks = 0;
    let scans = 0;

    for (const ev of events) {
      if (ev.isQrScan) scans++;
      else clicks++;
    }

    return {
      totalClicks: clicks,
      totalScans: scans,
      totalAll: events.length,
    };
  },
}));

onSessionChange(() => useAnalyticsStore.setState(useAnalyticsStore.getInitialState()));
