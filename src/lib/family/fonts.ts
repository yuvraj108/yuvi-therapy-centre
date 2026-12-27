// The report font travels inside the app, so PDFs work offline and look the same everywhere.
import f4 from './nunito-400.ttf?inline'
import f6 from './nunito-600.ttf?inline'
import f8 from './nunito-800.ttf?inline'
import { measurer, type Fonts } from './pdf.ts'
const raw = (u: string) => u.slice(u.indexOf(',') + 1)
export const FONTS: Fonts = { 400: raw(f4), 600: raw(f6), 800: raw(f8) }
export const measure = measurer(FONTS)
for (const w of [400, 600, 800] as const) { const face = new FontFace('Nunito Report', `url(data:font/ttf;base64,${FONTS[w]})`, { weight: String(w) }); document.fonts.add(face); void face.load() }
