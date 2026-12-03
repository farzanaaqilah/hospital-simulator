import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  server: {
    proxy: {
      // E-Ubat backend (local dev mock, or SSH tunnel to EC2)
      '/api/his': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
