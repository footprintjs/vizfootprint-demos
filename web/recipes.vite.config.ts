import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { brand } from '../scripts/brand/brand.mjs';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Use the same page as the gallery. Only the portable build inlines the lazy recipes.
const folders = {
  selections: ['site/recipes/selections', 'selections'],
  nearby: ['site/recipes/nearby', 'nearby'],
  calendar: ['site/recipes/calendar', 'calendar'],
  network: ['site/recipes/network', 'network'],
  install: ['site/install', 'install'],
  recall: ['site/recipes/recall', 'recall'],
  flights: ['site/flights', 'flights'],
  accessible: ['site/recipes/accessible', 'accessible'],
  catalog: ['site/recipes/catalog', 'catalog'],
  prices: ['site/recipes/prices', 'prices'],
  ranges: ['site/recipes/ranges', 'ranges'],
  custom: ['site/recipes/custom', 'custom'],
  recipes: ['site/recipes', 'recipes'],
} as const;

export default defineConfig(({ mode }) => {
  const [root, dist] = folders[Object.hasOwn(folders, mode) ? mode as keyof typeof folders : 'recipes'];
  return {
    root: here('./' + root + '/'),
    plugins: [react(), brand({ offline: true }), viteSingleFile()],
    resolve: { dedupe: ['react', 'react-dom'] },
    build: { outDir: here('../dist/' + dist + '/'), emptyOutDir: true },
  };
});
