import { defineConfig } from 'vite';
export default defineConfig({
  // Relative paths, so that the game also runs in a subfolder such as GitHub Pages'
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
});
