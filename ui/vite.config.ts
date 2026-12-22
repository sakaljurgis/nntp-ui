import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import viteCompression from 'vite-plugin-compression';
import { siteConfig } from './site.config';

const define = Object.fromEntries(
  Object.entries(siteConfig).map(([key, value]) => [
    `import.meta.env.VITE_${key.toUpperCase()}`,
    JSON.stringify(value),
  ])
);

export default defineConfig(({ mode }) => {
  // Not prefixed with VITE_, so that the address doesn't end up in the build.
  const target =
    loadEnv(mode, import.meta.dirname, 'POCKETBASE_').POCKETBASE_URL || 'http://127.0.0.1:8090';
  const proxy = { target, changeOrigin: true };

  return {
    plugins: [react(), viteCompression(), viteCompression({ algorithm: 'brotliCompress' })],
    server: {
      proxy: {
        '/api': proxy,
        '^/search\\?q=': proxy,
      },
    },
    build: {
      emptyOutDir: false,
    },
    define,
  };
});
