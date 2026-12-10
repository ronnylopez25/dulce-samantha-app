import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-motion': ['framer-motion', 'canvas-confetti'],
          'vendor-charts': ['recharts'],
          'vendor-supabase': ['@supabase/supabase-js'],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: 'Dulce Samantha - Gestión de Repostería',
        short_name: 'Dulce Samantha',
        description: 'Sistema administrativo en la nube para Dulce Samantha: encargos, recetas, costos, pagos y reportes.',
        theme_color: '#D81B60',
        background_color: '#FFF8FA',
        display: 'standalone',
        orientation: 'portrait-primary',
        start_url: '/',
        scope: '/',
        lang: 'es-VE',
        icons: [
          {
            src: '/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/ve\.dolarapi\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'tasas-bcv-cache',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 60 * 60 * 6,
              },
            },
          },
        ],
      },
    }),
  ],
});
