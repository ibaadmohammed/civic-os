import { create } from "zustand";

interface UIStore {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  qrOpen: boolean;
  setQrOpen: (open: boolean) => void;

  lightboxImage: string | null;
  openLightbox: (url: string) => void;
  closeLightbox: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  sidebarOpen: true,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  searchOpen: false,
  setSearchOpen: (open) => set({ searchOpen: open }),

  qrOpen: false,
  setQrOpen: (open) => set({ qrOpen: open }),

  lightboxImage: null,
  openLightbox: (url) => set({ lightboxImage: url }),
  closeLightbox: () => set({ lightboxImage: null }),
}));
