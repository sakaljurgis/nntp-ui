const SW_BUILD_ID = import.meta.env.VITE_SW_BUILD_ID;

// Log the service-worker version for debugging.
console.log(`Service worker version: ${SW_BUILD_ID}`);

// const cacheEndpoints = async (urls = []) => {
//   const cache = await caches.open(SW_BUILD_ID);
//   await cache.addAll(urls);
// };

const cacheEndpoints = async (urls = []) => {
  const cache = await caches.open(SW_BUILD_ID);

  if (urls.includes('/')) {
    const freshIndex = await fetch('/', { cache: 'reload' });
    await cache.put('/', freshIndex);
  }

  const remaining = urls.filter((url) => url !== '/');
  if (remaining.length) {
    await cache.addAll(remaining);
  }
};


const putInCache = async (request, response) => {
  // If the headers contain an x-service-worker-cache header or if the response
  // code isn't in the range of 2xx, then the file is not cached, even if it
  // meets prior criteria for caching.
  if (response.ok && !response.headers.has('X-Service-Worker-Cache')) {
    // Note that the argument to headers.has() in the above line is
    // case-insensitive. In HTTP/2, all headers are lowercased in any case
    // before they are transmitted.
    const cache = await caches.open(SW_BUILD_ID);
    await cache.put(request, response);
  }
};

self.addEventListener('install', (e) => {
  e.waitUntil(cacheEndpoints(['/', '/manifest.json']));
  self.skipWaiting();
});

const enableNavigationPreload = async () => {
  if (self.registration.navigationPreload) {
    await self.registration.navigationPreload.enable();
  }
};

const deleteCache = async (key) => {
  await caches.delete(key);
};

const deleteOldCaches = async () => {
  const cacheKeepList = [SW_BUILD_ID];
  const keyList = await caches.keys();
  const cachesToDelete = keyList.filter((key) => !cacheKeepList.includes(key));
  await Promise.all(cachesToDelete.map(deleteCache));
};

self.addEventListener('activate', (e) => {
  e.waitUntil(Promise.all([deleteOldCaches(), enableNavigationPreload()]));
  self.clients.claim();
});

self.addEventListener('message', (e) => {
  if (e.data === 'skipWaiting') {
    self.skipWaiting();
  }
});

const endsWithOneOf = (searchString, endPositions = []) => {
  for (let i = 0; i < endPositions.length; i++) {
    if (searchString.endsWith(endPositions[i])) {
      return true;
    }
  }
  return false;
};

const fetchRequest = (request) => {
  const headers = new Headers(request.headers);
  if (request.url.startsWith(self.location.origin)) {
    // Setting the custom headers only for same-origin requests. Otherwise, CORS
    // will block the request.
    headers.set('X-Service-Worker-Version', SW_BUILD_ID);
  }
  return fetch(
    new Request(request, {
      headers,
    })
  );
};

// Returns true if the request is an app asset.
const shouldCache = (request) => {
  if (request.method !== 'GET') {
    return false;
  }
  const url = new URL(request.url, `${self.location.protocol}//${self.location.host}`);
  const { pathname } = url;
  if (pathname.startsWith('/assets/') && endsWithOneOf(pathname, ['.js', '.css'])) {
    return true;
  }
  if (
    endsWithOneOf(pathname, ['.jpg', '.jpeg', '.png', '.svg', '.webp']) &&
    !pathname.startsWith('/images/')
  ) {
    return true;
  }
  return false;
};

const cacheFirst = async ({ request, preloadResponsePromise }) => {
  // See if a caches response to the request is available. If so, immediately
  // respond with that.
  const cachedRes = await caches.match(request);
  if (cachedRes) {
    return cachedRes;
  }

  // Next try to use (and cache) the preloaded response, if it exists. And if it
  // exists, respond with that.
  try {
    const preloadResponse = await preloadResponsePromise;
    if (preloadResponse) {
      if (shouldCache(request)) {
        putInCache(request, preloadResponse.clone());
      }
      return preloadResponse;
    }
  } catch (error) {
    console.error(error);
  }

  try {
    const networkRes = await fetchRequest(request);
    if (shouldCache(request)) {
      putInCache(request, networkRes.clone());
    }
    return networkRes;
  } catch (error) {
    console.error(error);
    if (request.method === 'GET' && request.headers.get('accept').includes('text/html')) {
      const cache = await caches.open(SW_BUILD_ID);
      const fallbackRes = await cache.match('/');
      if (fallbackRes) return fallbackRes;
    }
    return new Response(
      JSON.stringify({
        status: 408,
        code: 'network_error',
      }),
      {
        status: 408,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }
};

self.addEventListener('fetch', (e) => {
  // The browser requests videos in parts, which works only without changes to
  // the requests.
  const { pathname } = new URL(e.request.url);
  if (pathname.startsWith('/api/files/') && !shouldCache(e.request)) {
    return;
  }

  e.respondWith(cacheFirst({ request: e.request, preloadResponsePromise: e.preloadResponse }));
});
