import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath } from 'node:url'

const stub = fileURLToPath(new URL('./src/lib/empty.ts', import.meta.url))

// `--mode single` produces one self-contained HTML file for sharing the prototype.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind(), ...(mode === 'single' ? [viteSingleFile()] : [])],
  // jsPDF's optional HTML renderer is unused; YUVi draws reports directly.
  resolve: { alias: { html2canvas: stub, dompurify: stub, canvg: stub } },
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 2000 },
}))
