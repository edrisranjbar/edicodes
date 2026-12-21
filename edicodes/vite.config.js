import homePreview from './scripts/home-preview.js'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load environment variables from .env files
  const env = loadEnv(mode, process.cwd())
  const apiBase = (process.env.VITE_API_BASE_URL || env.VITE_API_BASE_URL ||
    'https://api.edrisranjbar.ir/api').replace(/\/+$/, '')

  return {
    plugins: [vue(), homePreview()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    // Pass environment variables to client
    define: {
      'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBase),
    }
  }
})
