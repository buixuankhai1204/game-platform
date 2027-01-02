import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import { pagesFor } from './scripts/pages.mjs';

export default defineConfig(({ mode }) => ({
  base: './',
  server: {
    port: Number(process.env.PORT) || 8080,
    strictPort: true,
    watch: { ignored: [`${import.meta.dirname}/.claude/worktrees/**`] },
  },
  build: {
    chunkSizeWarningLimit: 1600,
    license: { fileName: 'licenses.md' },
    rolldownOptions: { input: pagesFor(readdirSync(import.meta.dirname), mode) },
  },
}));
