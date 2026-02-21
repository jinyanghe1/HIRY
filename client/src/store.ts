import { create } from 'zustand';

interface AppState {
  // 全局加载状态
  loading: boolean;
  setLoading: (loading: boolean) => void;

  // 侧边栏折叠
  collapsed: boolean;
  toggleCollapsed: () => void;

  // 配置状态
  configLoaded: boolean;
  hasEmailConfig: boolean;
  hasZoomConfig: boolean;
  hasOpenAIConfig: boolean;
  setConfigStatus: (email: boolean, zoom: boolean, openai: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  loading: false,
  setLoading: (loading) => set({ loading }),
  
  collapsed: false,
  toggleCollapsed: () => set((state) => ({ collapsed: !state.collapsed })),
  
  configLoaded: false,
  hasEmailConfig: false,
  hasZoomConfig: false,
  hasOpenAIConfig: false,
  setConfigStatus: (email, zoom, openai) => set({
    configLoaded: true,
    hasEmailConfig: email,
    hasZoomConfig: zoom,
    hasOpenAIConfig: openai,
  }),
}));
