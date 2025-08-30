import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const useTunnel = env.VITE_USE_TUNNEL === '1';
  const tunnelHost = env.VITE_TUNNEL_DOMAIN || 'bid.learnersjam.com';

  return {
    plugins: [react()],
    server: {
      host: true,
      port: 5173,
      ...(useTunnel
        ? {
            // HMR over Cloudflared
            hmr: { protocol: 'wss', host: tunnelHost, clientPort: 443 },
            origin: `https://${tunnelHost}`, // helps HMR behind proxy
          }
        : {}),
      proxy: {
        '/api':       { target: 'http://localhost:3000', changeOrigin: true },
        '/images':    { target: 'http://localhost:3000', changeOrigin: true },
        '/uploads':   { target: 'http://localhost:3000', changeOrigin: true },
        '/socket.io': { target: 'http://localhost:3000', changeOrigin: true, ws: true },
      },
    },
  };
});
