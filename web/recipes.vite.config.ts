import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Use the same page as the gallery. Only the portable build inlines the lazy recipes.
export default defineConfig({
  root: here('./site/recipes/'),
  plugins: [react(), viteSingleFile()],
  resolve: { dedupe: ['react', 'react-dom'] },
  build: { outDir: here('../dist/recipes/'), emptyOutDir: true },
});
