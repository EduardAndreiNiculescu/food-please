import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// În dezvoltare, Vite trimite /api și /socket.io către serverul Node (port 3000).
// În producție, serverul servește direct folderul dist/, la aceeași adresă.
const target = process.env.NIBIRU_SERVER ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': target,
      '/socket.io': { target, ws: true },
    },
  },
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 800 },
});
