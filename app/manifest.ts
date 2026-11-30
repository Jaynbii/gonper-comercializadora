import type { MetadataRoute } from 'next'

// Manifiesto PWA de Gonper (Alex, 2026-11-30): el icono que se ve al
// instalar la app en la pantalla de inicio. Antes no había manifiesto
// y el icono era una G verde oscura de una paleta vieja; ahora el
// nombre, los iconos y los colores son los de Gonper (petróleo).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Gonper | Comercializadora',
    short_name: 'Gonper',
    description: 'Inventario, requisiciones y compras',
    start_url: '/',
    display: 'standalone',
    background_color: '#f2f2f2',
    theme_color: '#0e7490',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
