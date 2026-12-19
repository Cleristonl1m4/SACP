import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { hostname } from 'node:os';

// `npm run dev:lan` (SACP_LAN=1): o Vite escuta na rede local para outros computadores acessarem.
// Por IP o Vite já aceita; pelo nome do computador, só os nomes listados (proteção contra DNS rebinding).
const lan = process.env.SACP_LAN === '1';
const machine = hostname().toLowerCase();
const extraHosts = (process.env.SACP_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean);

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: lan ? true : undefined,
    allowedHosts: lan ? [machine, `${machine}.local`, ...extraHosts] : undefined,
    proxy: {
      '/api': {
        target: process.env.API_PROXY_TARGET || 'http://localhost:3001',
        changeOrigin: false,
        // Na rede local, repassa o IP real de cada computador (X-Forwarded-For): sem isso todos
        // chegariam à API como 127.0.0.1 e o bloqueio de login por IP valeria para todos juntos.
        xfwd: lan,
      },
    },
  },
  // Duas páginas: o SACP (index.html) e a página pública do link do acompanhamento (comissao/index.html),
  // que não carrega o restante do sistema e é a única publicada fora da rede.
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        comissao: fileURLToPath(new URL('./comissao/index.html', import.meta.url)),
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
