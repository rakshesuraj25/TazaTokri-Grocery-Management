import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

/**
 * Enforced Content-Security-Policy, added to the built index.html so it applies on any host
 * (Render static site, nginx, ...). The backend's origin is allowed when VITE_API_URL points to
 * another domain. Not applied in dev, where Vite needs inline scripts and websockets.
 * frame-ancestors and X-Frame-Options cannot be set this way; set them as response headers.
 */
function contentSecurityPolicy(): Plugin {
  let apiOrigin = ''
  return {
    name: 'tazatokri-csp',
    apply: 'build',
    configResolved(config) {
      const url = config.env.VITE_API_URL as string | undefined
      apiOrigin = url ? new URL(url).origin : ''
    },
    transformIndexHtml() {
      const policy = [
        "default-src 'self'",
        "script-src 'self' https://checkout.razorpay.com",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data: blob: https:",
        `connect-src 'self' ${apiOrigin} https://api.razorpay.com https://lumberjack.razorpay.com https://fonts.googleapis.com https://fonts.gstatic.com`
          .replace(/ +/g, ' '),
        'frame-src https://api.razorpay.com https://checkout.razorpay.com',
        "worker-src 'self'",
        "manifest-src 'self'",
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ].join('; ')
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'TazaTokri',
        short_name: 'TazaTokri',
        description: 'Fresh vegetables delivered to your door',
        theme_color: '#2F6B45',
        background_color: '#FBF8F1',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globPatterns: ['**/*.{js,css,html,ico,svg,woff2}', 'icons/*.png'],
        // Offline shell: SPA routes fall back to index.html, but never API calls or the MSW worker
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /mockServiceWorker\.js$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts-cache' },
          },
          {
            urlPattern: /\/images\/vegetables\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'vegetables-images-cache',
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 60 * 60 * 24 * 30,
              },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-charts': ['recharts'],
          'vendor-query': ['@tanstack/react-query', 'zustand', 'zod', 'react-hook-form'],
          'vendor-ui': ['lucide-react', 'i18next', 'react-i18next', 'decimal.js', 'sonner'],
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
