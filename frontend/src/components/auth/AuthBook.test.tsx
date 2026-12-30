/**
 * AuthBook 棉宣材质与墨晕层级测试（1 号本白棉宣定稿）：
 * 只验证纸叠/纹理/墨层结构与换页入口契约，不重测 LoginPageContent 表单业务
 * （表单业务由 RegisterPageContent.test.tsx 覆盖）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

vi.mock('./LoginPageContent', () => ({
  LoginPageContent: ({ onSwitchToRegister }: { onSwitchToRegister: () => void }) => (
    <button type="button" onClick={onSwitchToRegister}>去注册</button>
  ),
}))
vi.mock('./RegisterPageContent', () => ({
  RegisterPageContent: ({ onSwitchToLogin }: { onSwitchToLogin: () => void }) => (
    <button type="button" onClick={onSwitchToLogin}>去登录</button>
  ),
}))

import { AuthBook } from './AuthBook'

function renderBook(page: 'login' | 'register' = 'login', props: Partial<Parameters<typeof AuthBook>[0]> = {}) {
  const onClose = vi.fn()
  const onSwitchToPage = vi.fn()
  const utils = render(
    <MemoryRouter>
      <AuthBook
        open
        page={page}
        onClose={props.onClose ?? onClose}
        onSwitchToPage={props.onSwitchToPage ?? onSwitchToPage}
      />
    </MemoryRouter>,
  )
  return { ...utils, onClose: props.onClose ?? onClose, onSwitchToPage: props.onSwitchToPage ?? onSwitchToPage }
}

describe('AuthBook 本白棉宣登录册', () => {
  beforeEach(() => {
    cleanup()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('三张纸在 .bm-paper-stack 内带有机 clip-path，主纸挂棉宣纤维层且不吃点击', () => {
    const { container } = renderBook()
    const stack = container.querySelector('.bm-paper-stack')
    expect(stack).not.toBeNull()
    const unders = Array.from(stack!.querySelectorAll<HTMLElement>('.bm-sheet-under'))
    expect(unders).toHaveLength(2)
    // 色阶由主纸到衬纸逐层递深：DOM 底层 u2 在前、中层 u1 居中、主纸在纸叠最后不被遮挡
    expect(unders[0]).toHaveClass('bm-sheet-under-2')
    expect(unders[1]).toHaveClass('bm-sheet-under-1')
    expect(stack!.lastElementChild).toHaveClass('bm-card')
    unders.forEach((u) => {
      expect(u.style.clipPath).toMatch(/^path\('M/)
    })
    const card = stack!.querySelector('.bm-card') as HTMLElement
    expect(card).not.toBeNull()
    expect(card.style.clipPath).toMatch(/^path\('M/)
    // 主纸与两张衬纸轮廓不能是同一条路径
    expect(unders[0]!.style.clipPath).not.toBe(card.style.clipPath)
    const tex = card.querySelector('.cotton-paper-tex')!
    expect(tex).not.toBeNull()
    expect(tex.getAttribute('aria-hidden')).toBe('true')
    expect(tex.querySelectorAll('path')).toHaveLength(170)
    // 纤维层在两个 bm-face 之前（层叠顺序在表单下方）
    expect(tex.compareDocumentPosition(card.querySelector('.bm-face')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('墨层 .bm-ink 在纸叠外、是 .bm-book 直接子级，不被卡片 overflow:hidden 裁切', () => {
    const { container } = renderBook()
    const book = container.querySelector('.bm-book')!
    const stack = book.querySelector('.bm-paper-stack')!
    const ink = book.querySelector('.bm-ink')!
    expect(ink).not.toBeNull()
    expect(ink.parentElement).toBe(book)
    expect(stack.contains(ink)).toBe(false)
    expect(ink.getAttribute('data-on')).toBe('false')
  })

  it('grid 双面常驻：非当前面 visibility:hidden 且 aria-hidden，点击 backdrop 触发关闭', () => {
    const { container, onClose } = renderBook('login')
    const faces = container.querySelectorAll('.bm-face')
    expect(faces).toHaveLength(2)
    expect(faces[0]!.getAttribute('aria-hidden')).toBe('false')
    expect((faces[1] as HTMLElement).style.visibility).toBe('hidden')
    expect(faces[1]!.getAttribute('aria-hidden')).toBe('true')

    fireEvent.click(container.querySelector('.auth-backdrop')!)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('换页回调仍走原 switchTo：开启 reduced-motion 时立即回调目标页', () => {
    const originalMatchMedia = window.matchMedia
    vi.stubGlobal('matchMedia', (q: string) => ({
      matches: q.includes('prefers-reduced-motion'),
      media: q,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }))
    try {
      const { getByText, onSwitchToPage } = renderBook('login')
      fireEvent.click(getByText('去注册'))
      expect(onSwitchToPage).toHaveBeenCalledWith('register')
    } finally {
      vi.stubGlobal('matchMedia', originalMatchMedia)
    }
  })
})
