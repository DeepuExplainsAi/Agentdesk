import { defineConfig } from 'vite';
import solid from 'vite-plugin-solid';
export default defineConfig({
  plugins: [solid()],
  server: {
    host: '0.0.0.0',
    port: Number(process.env.AGENTDESK_WEB_PORT ?? 5173),
    allowedHosts: ['.e2b.app', 'localhost'],
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${process.env.AGENTDESK_API_PORT ?? 3001}`,
        changeOrigin: false,
      },
    },
  },
  // Keep every bundled font on the same origin; CSP deliberately rejects data-font URLs.
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
