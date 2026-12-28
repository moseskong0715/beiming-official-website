/**
 * 布局状态 — 侧边栏、主题偏好、移动端菜单
 * 供 layout/ 组件使用
 */

import { create } from 'zustand'

export type ThemeMode = 'dark' | 'light'

export const THEME_STORAGE_KEY = 'bm-theme'

export function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    // 无痕模式或禁用存储时退回默认深色
  }
  return 'dark'
}

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('paper-light', theme === 'light')
  root.dataset.theme = theme
  root.style.colorScheme = theme
}

function persistTheme(theme: ThemeMode): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // 忽略存储配额/权限错误，仍保持本次会话内生效
  }
}

interface LayoutState {
  sidebarOpen: boolean
  mobileMenuOpen: boolean
  theme: ThemeMode

  toggleSidebar: () => void
  setSidebarOpen: (open: boolean) => void
  toggleMobileMenu: () => void
  setMobileMenuOpen: (open: boolean) => void
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
}

export const useLayoutStore = create<LayoutState>((set) => ({
  sidebarOpen: true,
  mobileMenuOpen: false,
  theme: readInitialTheme(),

  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleMobileMenu: () => set((s) => ({ mobileMenuOpen: !s.mobileMenuOpen })),
  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),
  setTheme: (theme) => {
    persistTheme(theme)
    applyTheme(theme)
    set({ theme })
  },
  toggleTheme: () =>
    set((s) => {
      const next: ThemeMode = s.theme === 'dark' ? 'light' : 'dark'
      persistTheme(next)
      applyTheme(next)
      return { theme: next }
    }),
}))
