import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'path'

// 前端 mock 测试配置：强制走 Mock 模式（USE_MOCK = VITE_USE_MOCK !== 'false'），
// 测试用例统一放在 docs/test/frontend/ 下。
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      // 测试文件位于 app/ 之外的 docs/test/frontend/，JSX 运行时需显式指到 app/node_modules
      'react': path.resolve(__dirname, 'node_modules/react'),
      'react/jsx-dev-runtime': path.resolve(__dirname, 'node_modules/react/jsx-dev-runtime.js'),
      'react/jsx-runtime': path.resolve(__dirname, 'node_modules/react/jsx-runtime.js'),
      'react-router-dom': path.resolve(__dirname, 'node_modules/react-router-dom'),
      '@testing-library/react': path.resolve(__dirname, 'node_modules/@testing-library/react'),
      '@testing-library/user-event': path.resolve(__dirname, 'node_modules/@testing-library/user-event'),
    },
  },
  define: {
    'import.meta.env.VITE_USE_MOCK': JSON.stringify('true'),
  },
  server: {
    fs: {
      allow: ['..'],
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['../docs/test/frontend/**/*.test.{ts,tsx}'],
    css: false,
    testTimeout: 20000,
  },
})
