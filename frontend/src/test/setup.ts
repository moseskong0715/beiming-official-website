import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

/**
 * vitest 没开 globals，@testing-library/react 的自动 cleanup 就不会注册，
 * 同一个文件里多次 render 会一直往上叠 DOM —— 于是 getByRole 报
 * 「Found multiple elements」。这里显式补上。
 */
afterEach(() => {
  cleanup()
})

/**
 * Node 22+ 自带实验性 localStorage，未提供 --localstorage-file 时为 undefined；
 * jsdom 也不保证挂到全局。zustand persist 依赖它，这里补一个内存实现。
 */
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>()
  const memoryStorage = {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => (store.has(key) ? store.get(key)! : null),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, String(value))
    },
  } as Storage
  Object.defineProperty(globalThis, 'localStorage', {
    value: memoryStorage,
    configurable: true,
    writable: true,
  })
}

/**
 * jsdom 不实现 window.matchMedia，而 LibraryShell.toggleSide 用
 * `matchMedia('(max-width: 1023px)')` 判断窄屏分流（12-23 加的）。
 * 默认一律不匹配（= 桌面宽屏）；要测窄屏的用例自己覆盖 window.matchMedia。
 */
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
    configurable: true,
    writable: true,
  })
}
