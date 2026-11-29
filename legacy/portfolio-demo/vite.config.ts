import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    viteStaticCopy({
      // Runtime-fetched data (job JSON, manifest, PDFs, art) ships as-is under /assets.
      targets: ['jobs', 'js', 'pdf', 'media'].map(dir => ({ src: `assets/${dir}`, dest: 'assets' })),
    }),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        job: path.resolve(__dirname, 'job.html'),
        notFound: path.resolve(__dirname, '404.html'),
      },
    },
  },
  server: { port: 3000 },
});
