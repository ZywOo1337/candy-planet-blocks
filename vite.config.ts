import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createAi2DMiddleware } from './server/ai2d.ts';

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'HINT_'), ...process.env };
  const handleAi = createAi2DMiddleware({
    apiKey: env.HINT_API_KEY?.trim() ?? '',
    baseUrl: env.HINT_BASE_URL?.trim() ?? '',
    model: env.HINT_MODEL?.trim() ?? '',
  });

  return {
    base: './',
    publicDir: 'node_modules/blockly/media',
    build: {
      chunkSizeWarningLimit: 750,
      rollupOptions: {
        output: {
          manualChunks: {
            blockly: ['blockly/core', 'blockly/msg/zh-hans'],
            react: ['react', 'react-dom'],
          },
        },
      },
    },
    plugins: [
      react(),
      {
        name: 'local-ai-2d-api',
        configureServer(server) {
          server.middlewares.use('/api/ai', handleAi);
        },
        configurePreviewServer(server) {
          server.middlewares.use('/api/ai', handleAi);
        },
      },
    ],
    server: { host: true, port: 5178, strictPort: true },
    preview: { host: true, port: 4178, strictPort: true },
  };
});
