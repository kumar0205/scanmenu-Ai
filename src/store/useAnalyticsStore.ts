import { create } from 'zustand';
import type { DayAnalytics, MonthAnalytics } from '../types';
import { fetchDayAnalytics, fetchWeekAnalytics, fetchMonthAnalytics } from '../firebase/analyticsDb';

interface AnalyticsState {
  activeRestaurantId: string | null;
  dayData: Record<string, DayAnalytics | null>; // keyed by `${restaurantId}::${date}`
  weekData: Record<string, DayAnalytics[] | null>; // keyed by `${restaurantId}::${dates}`
  monthData: Record<string, MonthAnalytics | null>; // keyed by `${restaurantId}::${month}`
  loading: Record<'day' | 'week' | 'month', boolean>;

  ensureRestaurant: (restaurantId: string | null) => void;
  getDayData: (restaurantId: string, dateStr: string, force?: boolean) => Promise<DayAnalytics | null>;
  getWeekData: (restaurantId: string, dates: string[], force?: boolean) => Promise<DayAnalytics[]>;
  getMonthData: (restaurantId: string, monthStr: string, force?: boolean) => Promise<MonthAnalytics | null>;

  setDayData: (restaurantId: string, dateStr: string, data: DayAnalytics | null) => void;
  setWeekData: (restaurantId: string, dates: string[], data: DayAnalytics[]) => void;
  setMonthData: (restaurantId: string, monthStr: string, data: MonthAnalytics | null) => void;

  clearCache: () => void;
}

const makeKey = (restaurantId: string, key: string) => `${restaurantId}::${key}`;

export const useAnalyticsStore = create<AnalyticsState>((set, get) => ({
  activeRestaurantId: null,
  dayData: {},
  weekData: {},
  monthData: {},
  loading: {
    day: false,
    week: false,
    month: false,
  },

  ensureRestaurant: (restaurantId) => {
    if (get().activeRestaurantId !== restaurantId) {
      set({
        activeRestaurantId: restaurantId,
        dayData: {},
        weekData: {},
        monthData: {},
        loading: { day: false, week: false, month: false },
      });
    }
  },

  getDayData: async (restaurantId, dateStr, force = false) => {
    get().ensureRestaurant(restaurantId);
    const cacheKey = makeKey(restaurantId, dateStr);
    const cached = get().dayData[cacheKey];
    if (!force && cached !== undefined) {
      return cached;
    }

    set((state) => ({ loading: { ...state.loading, day: true } }));
    try {
      const data = await fetchDayAnalytics(restaurantId, dateStr);
      if (get().activeRestaurantId === restaurantId) {
        set((state) => ({
          dayData: { ...state.dayData, [cacheKey]: data },
          loading: { ...state.loading, day: false },
        }));
      }
      return data;
    } catch (err) {
      console.error('fetchDayAnalytics failed:', err);
      set((state) => ({ loading: { ...state.loading, day: false } }));
      return null;
    }
  },

  getWeekData: async (restaurantId, dates, force = false) => {
    get().ensureRestaurant(restaurantId);
    const cacheKey = makeKey(restaurantId, dates.join('_'));
    const cached = get().weekData[cacheKey];
    if (!force && cached !== undefined && cached !== null) {
      return cached;
    }

    set((state) => ({ loading: { ...state.loading, week: true } }));
    try {
      const data = await fetchWeekAnalytics(restaurantId, dates);
      if (get().activeRestaurantId === restaurantId) {
        set((state) => ({
          weekData: { ...state.weekData, [cacheKey]: data },
          loading: { ...state.loading, week: false },
        }));
      }
      return data;
    } catch (err) {
      console.error('fetchWeekAnalytics failed:', err);
      set((state) => ({ loading: { ...state.loading, week: false } }));
      return [];
    }
  },

  getMonthData: async (restaurantId, monthStr, force = false) => {
    get().ensureRestaurant(restaurantId);
    const cacheKey = makeKey(restaurantId, monthStr);
    const cached = get().monthData[cacheKey];
    if (!force && cached !== undefined) {
      return cached;
    }

    set((state) => ({ loading: { ...state.loading, month: true } }));
    try {
      const data = await fetchMonthAnalytics(restaurantId, monthStr);
      if (get().activeRestaurantId === restaurantId) {
        set((state) => ({
          monthData: { ...state.monthData, [cacheKey]: data },
          loading: { ...state.loading, month: false },
        }));
      }
      return data;
    } catch (err) {
      console.error('fetchMonthAnalytics failed:', err);
      set((state) => ({ loading: { ...state.loading, month: false } }));
      return null;
    }
  },

  setDayData: (restaurantId, dateStr, data) => {
    const cacheKey = makeKey(restaurantId, dateStr);
    set((state) => ({
      activeRestaurantId: restaurantId,
      dayData: { ...state.dayData, [cacheKey]: data },
      loading: { ...state.loading, day: false },
    }));
  },

  setWeekData: (restaurantId, dates, data) => {
    const cacheKey = makeKey(restaurantId, dates.join('_'));
    set((state) => ({
      activeRestaurantId: restaurantId,
      weekData: { ...state.weekData, [cacheKey]: data },
      loading: { ...state.loading, week: false },
    }));
  },

  setMonthData: (restaurantId, monthStr, data) => {
    const cacheKey = makeKey(restaurantId, monthStr);
    set((state) => ({
      activeRestaurantId: restaurantId,
      monthData: { ...state.monthData, [cacheKey]: data },
      loading: { ...state.loading, month: false },
    }));
  },

  clearCache: () => set({ dayData: {}, weekData: {}, monthData: {} }),
}));
