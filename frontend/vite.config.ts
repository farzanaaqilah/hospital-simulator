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
      // Backend E-Ubat (mock dev tempatan, atau terowong SSH ke EC2)
      '/api/his': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
