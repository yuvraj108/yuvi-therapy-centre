import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath } from 'node:url'

const stub = fileURLToPath(new URL('./src/lib/empty.ts', import.meta.url))

// `--mode single` produces one self-contained HTML file for sharing the prototype.
// `--mode sensory` builds the separate sensory assessment in sensory/, which shares only the look of YUVi.
export default defineConfig(({ mode }) => ({
  root: mode === 'sensory' ? 'sensory' : undefined,
  plugins: [react(), tailwind(), ...(mode !== 'production' && mode !== 'development' ? [viteSingleFile()] : [])],
  // jsPDF's optional HTML renderer is unused; YUVi draws reports directly.
  resolve: { alias: { html2canvas: stub, dompurify: stub, canvg: stub } },
  build: { outDir: mode === 'sensory' ? '../dist/sensory' : mode === 'single' ? 'dist-single' : 'dist', emptyOutDir: true, chunkSizeWarningLimit: 2000 },
}))
