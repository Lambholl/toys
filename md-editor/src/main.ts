import { createApp } from 'vue'
// 组件和 ElMessage 等服务的样式由 unplugin 按需注入；深色主题变量需要全局引入
import 'element-plus/theme-chalk/dark/css-vars.css'
import 'github-markdown-css/github-markdown.css'
import './style.css'
import App from './App.vue'

// Element Plus 的深色主题靠 html.dark 切换，这里让它跟随系统设置
const media = window.matchMedia('(prefers-color-scheme: dark)')
const applyTheme = (): void => {
  document.documentElement.classList.toggle('dark', media.matches)
}
applyTheme()
media.addEventListener('change', applyTheme)

createApp(App).mount('#app')
