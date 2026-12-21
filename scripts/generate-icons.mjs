// Genera los iconos PNG de la app a partir de public/favicon.svg
// Uso: npm run icons
import sharp from 'sharp'
import { readFile } from 'node:fs/promises'

const svg = await readFile(new URL('../public/favicon.svg', import.meta.url), 'utf8')
// Versión cuadrada sin esquinas redondeadas (iOS y Android ya recortan el icono a su forma)
const square = svg.replace('rx="112"', 'rx="0"')
// Versión "maskable": el dibujo más pequeño para que no se corte en Android
const maskable = square.replace('<path d="M371', '<g transform="translate(51.2 51.2) scale(0.8)"><path d="M371').replace('</svg>', '</g></svg>')

const out = (name) => new URL(`../public/${name}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')

const jobs = [
  [square, 180, 'apple-touch-icon.png'],
  [square, 192, 'pwa-192.png'],
  [square, 512, 'pwa-512.png'],
  [maskable, 512, 'pwa-maskable-512.png'],
]
for (const [src, size, name] of jobs) {
  await sharp(Buffer.from(src), { density: 300 }).resize(size, size).flatten({ background: '#050505' }).png().toFile(out(name))
  console.log('✔', name)
}
