import { create } from 'zustand';

interface AppState {
  // 侧边栏折叠
  collapsed: boolean;
  toggleCollapsed: () => void;

  // 配置状态
  configLoaded: boolean;
  hasEmailConfig: boolean;
  hasZoomConfig: boolean;
  hasDeepSeekConfig: boolean;
  hasWhisperConfig: boolean;
  hasAnythingLLMConfig: boolean;
  setConfigStatus: (email: boolean, zoom: boolean, deepseek: boolean, whisper: boolean, anythingllm: boolean) => void;
}

export const useAppStore = create<AppState>((set) => ({
  collapsed: false,
  toggleCollapsed: () => set((state) => ({ collapsed: !state.collapsed })),
  
  configLoaded: false,
  hasEmailConfig: false,
  hasZoomConfig: false,
  hasDeepSeekConfig: false,
  hasWhisperConfig: false,
  hasAnythingLLMConfig: false,
  setConfigStatus: (email, zoom, deepseek, whisper, anythingllm) => set({
    configLoaded: true,
    hasEmailConfig: email,
    hasZoomConfig: zoom,
    hasDeepSeekConfig: deepseek,
    hasWhisperConfig: whisper,
    hasAnythingLLMConfig: anythingllm,
  }),
}));
