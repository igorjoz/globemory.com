import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/server/local.env',
        '**/.cache/photos*/**',
      ],
    },
    proxy: { '/api': 'http://127.0.0.1:3101' },
  },
  preview: { proxy: { '/api': 'http://127.0.0.1:3102' } },
})
