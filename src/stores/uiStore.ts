import { create } from 'zustand';

interface UiStore {
  sidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  globalSearch: string;
  toggleSidebar: () => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setGlobalSearch: (q: string) => void;
}

export const useUiStore = create<UiStore>((set) => ({
  sidebarCollapsed: false,
  mobileDrawerOpen: false,
  globalSearch: '',
  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileDrawerOpen: (open) => set({ mobileDrawerOpen: open }),
  setGlobalSearch: (q) => set({ globalSearch: q }),
}));
