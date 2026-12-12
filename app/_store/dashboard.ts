import { create } from 'zustand';

type FeedSort = 'latest' | 'upvoted' | 'oldest-unresolved';

interface DashboardStore {
  // Feed filters
  feedSort: FeedSort;
  feedCategory: string;
  feedStatus: string;
  setFeedSort: (sort: FeedSort) => void;
  setFeedCategory: (category: string) => void;
  setFeedStatus: (status: string) => void;

  // Map view
  mapView: 'heat' | 'pins' | 'zones';
  setMapView: (view: 'heat' | 'pins' | 'zones') => void;

  // Ward comparison
  ward1: string;
  ward2: string;
  setWard1: (ward: string) => void;
  setWard2: (ward: string) => void;

  // Reset
  resetFilters: () => void;
}

export const useDashboardStore = create<DashboardStore>((set) => ({
  // Feed filters
  feedSort: 'latest',
  feedCategory: '',
  feedStatus: '',
  setFeedSort: (sort) => set({ feedSort: sort }),
  setFeedCategory: (category) => set({ feedCategory: category }),
  setFeedStatus: (status) => set({ feedStatus: status }),

  // Map view
  mapView: 'zones',
  setMapView: (view) => set({ mapView: view }),

  // Ward comparison
  ward1: '',
  ward2: '',
  setWard1: (ward) => set({ ward1: ward }),
  setWard2: (ward) => set({ ward2: ward }),

  // Reset
  resetFilters: () => set({
    feedSort: 'latest',
    feedCategory: '',
    feedStatus: '',
  }),
}));
