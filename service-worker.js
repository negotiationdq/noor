/* نور cleanup worker: deletes its own caches, unregisters itself, reloads once. */
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      try {
        const keys = await caches.keys();
        await Promise.all(keys.filter((k) => k.startsWith("noor-")).map((k) => caches.delete(k)));
      } catch (e) {}
      try {
        const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const c of clients) { try { c.navigate(c.url); } catch (e) {} }
      } catch (e) {}
      try { await self.registration.unregister(); } catch (e) {}
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(() => new Response("التطبيق ده اتشال من النت.", { headers: { "Content-Type": "text/html; charset=utf-8" } })));
  }
});
