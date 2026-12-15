import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // allowedHosts lets the dev server be reached through public preview tunnels
  // (Cloudflare quick tunnels, localhost.run, Pinggy).
  server: {
    host: true,
    port: 5173,
    allowedHosts: ['.trycloudflare.com', '.lhr.life', '.localhost.run', '.pinggy-free.link', '.free.pinggy.net', '.pinggy.link'],
  },
});
