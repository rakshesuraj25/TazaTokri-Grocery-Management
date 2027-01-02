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
        // The shop's own vegetable photos come from the backend, which has no https on a developer's computer.
        `img-src 'self' data: blob: https: ${apiOrigin}`.trim(),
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
        // The browser opens the connection to the shop's server while the app is still loading.
        ...(apiOrigin
          ? [
              {
                tag: 'link',
                attrs: { rel: 'preconnect', href: apiOrigin, crossorigin: '' },
                injectTo: 'head' as const,
              },
            ]
          : []),
      ]
    },
  }
}

/** Our own pictures: shown at once from the phone, then checked for a newer one in the background. */
const keptOnPhone = (cacheName: string, urlPattern: RegExp, type: string) => ({
  urlPattern,
  handler: 'StaleWhileRevalidate' as const,
  options: {
    cacheName,
    // The host answers a missing file with the app's own page; never keep that as a picture.
    cacheableResponse: { headers: { 'content-type': type } },
    expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
  },
})

/**
 * Libraries that change seldom get their own files, so a phone keeps them after an update of the shop.
 * React's core is named first and on its own: when it lands in another file, two files wait for each other and the page
 * stays blank.
 */
const VENDOR_FILES: [file: string, libraries: string[]][] = [
  ['vendor-react', ['react', 'react-dom', 'scheduler', 'react-router', 'react-router-dom']],
  // `clsx` is named here because charts use it too: without this it lands in the chart file,
  // and then every visitor downloads the charts, which only the Reports page needs.
  [
    'vendor-ui',
    ['lucide-react', 'i18next', 'react-i18next', 'decimal.js', 'sonner', 'clsx', 'tailwind-merge'],
  ],
  ['vendor-query', ['@tanstack/react-query', '@tanstack/query-core', 'zustand']],
  ['vendor-forms', ['zod', 'react-hook-form', '@hookform/resolvers']],
  ['vendor-charts', ['recharts']],
]

function vendorChunk(id: string): string | undefined {
  // Small helpers of the build tool that React needs before anything else.
  if (id.includes('commonjsHelpers')) return 'vendor-react'
  const library = id.replaceAll('\\', '/').split('/node_modules/').at(-1)
  if (!library || !id.includes('node_modules')) return undefined
  return VENDOR_FILES.find(([, names]) => names.some((name) => library.startsWith(`${name}/`)))?.[0]
}

/** Stops the build when React's file needs another one: the shop would open as a blank page. */
function reactComesFirst(): Plugin {
  return {
    name: 'react-comes-first',
    generateBundle(_options, files) {
      for (const file of Object.values(files)) {
        if (file.type === 'chunk' && file.name === 'vendor-react' && file.imports.length > 0)
          this.error(`vendor-react must not import other files, but needs ${file.imports.join(', ')}`)
      }
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    contentSecurityPolicy(),
    reactComesFirst(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'icons/*.svg'],
      manifest: {
        name: 'TazaTokri',
        short_name: 'TazaTokri',
        description: 'Fresh vegetables delivered to your door',
        theme_color: '#0c4a50',
        background_color: '#f3f8f7',
        display: 'standalone',
        // The counter tablet is often held sideways.
        orientation: 'any',
        start_url: '/',
        // Press the app's icon for long: straight to these pages.
        shortcuts: [
          { name: 'My orders', url: '/shop/orders' },
          { name: 'My tokri', url: '/shop?cart=1' },
        ],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        // Phone alerts: public/push-sw.js.
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,ico,svg,woff2}', 'icons/*.png'],
        // Only the owner's Reports page draws charts, so customers' phones do not download them.
        globIgnores: ['**/vendor-charts-*.js', 'push-sw.js'],
        // Offline shell: SPA routes fall back to index.html, but never API calls or the MSW worker
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /mockServiceWorker\.js$/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-cache' },
          },
          {
            // The letters themselves, so the counter also looks right after days without internet.
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-font-files',
              expiration: { maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          // Every vegetable has a small and a big photo, and many have a picture with a face.
          keptOnPhone(
            'vegetables-images-cache',
            /\/(vegetables\/(small\/)?[\w-]+|hero-produce)\.jpg$/i,
            'image/jpeg',
          ),
          keptOnPhone('friends-images-cache', /\/friends\/[\w-]+\.webp$/i, 'image/webp'),
          keptOnPhone('dishes-images-cache', /\/dishes\/(small\/)?[\w-]+\.webp$/i, 'image/webp'),
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Joins very small files, so a page does not need dozens of requests to open.
        experimentalMinChunkSize: 12_000,
        manualChunks: vendorChunk,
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
