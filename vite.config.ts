import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: { port: Number(process.env.PORT) || 8080, strictPort: true },
  build: {
    chunkSizeWarningLimit: 1600,
    license: { fileName: 'licenses.md' },
    rolldownOptions: { input: ['index.html', 'coin-room.html'] },
  },
});
