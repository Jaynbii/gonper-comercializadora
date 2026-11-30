import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Icono de instalación (Alex, 2026-11-30): «hay que cambiar el logo de
// cuando se instala». Al instalar la app, el icono de la pantalla de
// inicio era una G verde oscura (#164E41) de una paleta vieja, no el
// logo de Gonper. Ahora es la G blanca sobre petróleo, con manifiesto
// PWA (nombre, iconos 192/512, colores) y apple-icon para iOS.
function leer(ruta: string): Buffer {
  return readFileSync(new URL(ruta, import.meta.url))
}

function pngValido(buf: Buffer, lado: number): void {
  // Firma PNG + ancho/alto del encabezado IHDR (bytes 16-23, big-endian).
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(buf.readUInt32BE(16), lado)
  assert.equal(buf.readUInt32BE(20), lado)
}

test('icono: el favicon es la G blanca sobre petróleo, no la verde vieja', () => {
  const svg = leer('../app/icon.svg').toString('utf8').toLowerCase()
  assert.ok(!svg.includes('#164e41'), 'el icono sigue verde oscuro')
  assert.ok(!svg.includes('#f6f4ef'), 'el icono sigue con el blanco viejo')
  assert.ok(svg.includes('#0e7490'), 'el icono debe ser petróleo')
  assert.ok(svg.includes('#ffffff'), 'la G debe ser blanca')
})

test('icono: el manifiesto PWA nombra a Gonper con sus iconos y colores', () => {
  const manifiesto = leer('../app/manifest.ts').toString('utf8')
  assert.ok(manifiesto.includes('Gonper'), 'el manifiesto no nombra a Gonper')
  assert.ok(manifiesto.includes('192x192'), 'falta el icono 192')
  assert.ok(manifiesto.includes('512x512'), 'falta el icono 512')
  assert.ok(manifiesto.includes('standalone'), 'la app debe abrir sola')
  assert.ok(manifiesto.includes('#0e7490'), 'theme_color debe ser petróleo')
})

test('icono: los PNG de instalación existen y miden lo que dicen', () => {
  pngValido(leer('../public/icon-192.png'), 192)
  pngValido(leer('../public/icon-512.png'), 512)
  pngValido(leer('../app/apple-icon.png'), 180)
})
