/* Phone alerts. Loaded by the app's service worker (see workbox.importScripts in vite.config.ts), so an alert
   also arrives when the app is closed. The text comes locked from our own server. */
self.addEventListener('push', (event) => {
  let alert = {}
  try {
    alert = event.data.json()
  } catch {
    // An alert without readable text still opens the app.
  }
  event.waitUntil(
    self.registration.showNotification(alert.title || 'TazaTokri', {
      body: alert.body || '',
      icon: '/icons/icon-192.png',
      // Android draws the badge in one colour: it needs a picture with a see-through background.
      badge: '/icons/badge-96.png',
      tag: alert.tag,
      renotify: Boolean(alert.tag),
      data: { url: alert.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const wanted = event.notification.data && event.notification.data.url
  // Only pages of this app.
  const url = typeof wanted === 'string' && /^\/(?!\/)/.test(wanted) ? wanted : '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (open) => {
      const page = open.find((c) => new URL(c.url).origin === self.location.origin)
      if (!page) return self.clients.openWindow(url)
      await page.focus()
      return page.navigate(url).catch(() => self.clients.openWindow(url))
    }),
  )
})
