import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:demo` produces ONE self-contained HTML file that runs the whole app against
// an in-browser fake backend (sample data, nothing saved). The normal build never includes it.
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    plugins: [react(), ...(demo ? [viteSingleFile()] : [])],
    define: { __DEMO__: JSON.stringify(demo) },
    build: demo ? { outDir: 'dist-demo' } : {},
    server: { port: 5173 },
    test: { globals: false },
  };
});
