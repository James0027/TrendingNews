import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  resolve: { alias: { '@shared': join(import.meta.dirname, 'shared') } },
  plugins: [react()],
  build: { outDir: 'dist-static', emptyOutDir: true },
  define: { 'import.meta.env.VITE_SNAPSHOT_URL': JSON.stringify(process.env.VITE_SNAPSHOT_URL ?? '/data/live.json') },
})
