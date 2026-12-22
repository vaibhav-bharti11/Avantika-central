import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // prompt, not autoUpdate: src/pwa.ts registers onNeedRefresh and shows a Reload bar, and the plugin's
      // silent reload in autoUpdate would never show that bar, so a new build could reload the page
      // while someone is typing a target. The bar is what asks.
      registerType: 'prompt',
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
