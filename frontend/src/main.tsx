import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { applyTheme, useLayoutStore } from './store/layoutStore'

// 在首帧渲染前把当前主题挂到 <html>，避免深浅模式刷新闪烁
applyTheme(useLayoutStore.getState().theme)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
