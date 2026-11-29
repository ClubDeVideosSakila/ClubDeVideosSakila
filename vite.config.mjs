import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  const port = env.PORT || 8765;
  const origin = env.APP_ORIGIN || 'http://127.0.0.1:' + port;
  return {
    root: 'vue', base: './', plugins: [vue()],
    build: { outDir: '../dist', emptyOutDir: true },
    server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: {
      '/api': { target: 'http://127.0.0.1:' + port, configure(proxy) {
        proxy.on('proxyReq', (out, req) => {
          if (req.headers.origin === 'http://127.0.0.1:5173') out.setHeader('Origin', origin);
        });
      } }
    } }
  };
});
