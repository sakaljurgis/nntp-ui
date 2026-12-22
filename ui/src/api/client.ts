import PocketBase from 'pocketbase';

// PocketBase serves this app, so the API is always on the same host. During
// development, Vite proxies the requests (see vite.config.ts).
export const pb = new PocketBase('/');
