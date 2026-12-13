import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';
const at = (f) => path.join(import.meta.dirname, f).replaceAll('\\', '/');
const extensions = ['.web.tsx', '.web.ts', '.web.jsx', '.web.js', '.tsx', '.ts', '.jsx', '.mjs', '.js', '.json'];
const rewrite = { name: 'routes', configureServer(s) { s.middlewares.use(route); }, configurePreviewServer(s) { s.middlewares.use(route); } };
function route(q, _r, n) { const p = q.url.split('?')[0]; if (p.startsWith('/panel/') ) q.url = '/panel.html'; if (p === '/demo') q.url = '/demo.html'; n(); }
export default defineConfig({
  root: import.meta.dirname, publicDir: 'public', plugins: [react(), rewrite],
  define: { __DEV__: 'false', global: 'globalThis', 'process.env.NODE_ENV': '"production"' },
  resolve: { alias: [
    { find: '@app', replacement: at('code/app') },
    { find: /^react-native$/, replacement: at('src/react-native.js') },
    { find: 'react-native-notify-kit', replacement: at('src/notify.js') },
    { find: '@react-native-async-storage/async-storage', replacement: at('src/storage.js') },
    { find: 'socket.io-client', replacement: at('src/shim/socket.js') },
    { find: 'node:sqlite', replacement: at('src/shim/sqlite.js') },
    { find: 'node:crypto', replacement: at('src/shim/crypto.js') },
    { find: /^node:.*/, replacement: at('src/shim/empty.js') },
    { find: /^express$/, replacement: at('src/shim/express.js') },
  ], extensions, dedupe: ['react', 'react-dom', 'react-native-web'] },
  build: { target: 'es2022', outDir: 'dist', chunkSizeWarningLimit: 3000, rollupOptions: { input: ['index.html', 'demo.html', 'app.html', 'panel.html'].map((f) => at(f)) } },
  preview: { host: '127.0.0.1', port: 5199, strictPort: true },
});
