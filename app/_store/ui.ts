import { create } from 'zustand';

interface UIStore {
  // Sidebar
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // Search (mobile)
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;

  // QR Modal
  qrOpen: boolean;
  setQrOpen: (open: boolean) => void;

  // Lightbox
  lightboxImage: string | null;
  openLightbox: (url: string) => void;
  closeLightbox: () => void;
}

export const useUIStore = create<UIStore>((set) => ({
  // Sidebar
  sidebarOpen: true,
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  // Search
  searchOpen: false,
  setSearchOpen: (open) => set({ searchOpen: open }),

  // QR Modal
  qrOpen: false,
  setQrOpen: (open) => set({ qrOpen: open }),

  // Lightbox
  lightboxImage: null,
  openLightbox: (url) => set({ lightboxImage: url }),
  closeLightbox: () => set({ lightboxImage: null }),
}));
