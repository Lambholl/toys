import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

export default defineConfig({
  plugins: [
    vue(),
    // ElMessage、ElMessageBox 这类函数式 API 通过自动导入获得按需样式；
    // 手写 import { ElMessage } from 'element-plus' 不会带上它的 CSS
    AutoImport({
      resolvers: [ElementPlusResolver()],
      dts: 'src/auto-imports.d.ts',
    }),
    Components({
      resolvers: [ElementPlusResolver()],
      dts: 'src/components.d.ts',
    }),
  ],
  // 默认的 localhost 在部分 Windows 环境只绑定 IPv6，内置预览会连不上
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
})
