import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'CrediConfiable · Mi Crédito',
        short_name: 'Mi Crédito',
        description: 'Consulta tus créditos, cuotas pendientes, cronograma e historial de pagos.',
        theme_color: '#114885',
        background_color: '#f4f7fb',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        lang: 'es-PE',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}'],
        navigateFallback: '/index.html',
      },
    }),
  ],
  server: {
    port: 5174,
    proxy: {
      '/api/v1': {
        target: 'http://localhost:5288',
        changeOrigin: true,
      },
    },
  },
})
