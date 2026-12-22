import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // autoUpdate, not prompt: this is an operations dashboard, and a precached bundle serving last
      // hour's figures under a current timestamp is worse than a reload.
      registerType: 'autoUpdate',
      injectRegister: null,
      manifest: {
        name: 'Avantika Central Intelligence',
        short_name: 'Avantika CI',
        description: 'One screen. Four outlets. All intelligence.',
        theme_color: '#FAF7F2',
        background_color: '#FAF7F2',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  server: {
    host: true,
    allowedHosts: true,
  },
})
