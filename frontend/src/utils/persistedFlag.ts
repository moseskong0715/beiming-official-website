/**
 * 一字节的本地偏好读写（资源库两侧抽屉的折叠态）。
 *
 * 为什么单独抽一个：`localStorage` 在隐私模式、被禁用、或者 Node 单测环境里会直接抛，
 * 而这类「刷新要不要记住」的偏好不该把页面搞崩 —— 云盘 `AppShell.vue` 那边
 * 是同一套兜底（`try { localStorage.getItem } catch { return false }`），
 * 这里照抄，省得每个调用点各写一遍 try。
 */

export function readFlag(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key)
    return raw === null ? fallback : raw === '1'
  } catch {
    return fallback
  }
}

export function writeFlag(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, value ? '1' : '0')
  } catch {
    /* 存不了就算了：偏好丢了不影响用 */
  }
}
