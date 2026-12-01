import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

// Icono de instalación (Alex, 2026-11-30): «hay que cambiar el logo de
// cuando se instala» y «¿no puedes usar el logo?» y «que diga gonper
// como el logo». Al instalar la app, el icono de la pantalla de inicio
// era una G verde oscura (#164E41) de una paleta vieja, no el logo de
// Gonper. Ahora es EL LOGO: la palabra GONPER con el cubo aqua como O,
// recortada de public/logo-gonper.png, SIN FONDO (transparente, como el
// logo original — Alex, 30 nov 22:21: «el nombre o logo de la app era
// sin fondo»), con manifiesto PWA (nombre, iconos 192/512, colores) y
// apple-icon para iOS. El favicon de la pestaña sigue siendo la G
// blanca sobre petróleo, que a 16 px se lee mejor que el logo entero.
function leer(ruta: string): Buffer {
  return readFileSync(new URL(ruta, import.meta.url))
}

function pngValido(buf: Buffer, lado: number): void {
  // Firma PNG + ancho/alto del encabezado IHDR (bytes 16-23, big-endian).
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(buf.readUInt32BE(16), lado)
  assert.equal(buf.readUInt32BE(20), lado)
}

function leerPng(buf: Buffer): {
  ancho: number
  alto: number
  tipoColor: number
  datos: Buffer
} {
  // PNG mínimo: firma + IHDR fijo en el offset 8 + un solo IDAT. Los
  // iconos se generan con filtro 0 en todas las filas (ver el script
  // de generación), así que no hay que desfiltrar: cada fila es el
  // byte 0 seguido de los pixeles RGB/RGBA tal cual.
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  const ihdr = buf.subarray(8, 33)
  assert.equal(ihdr.readUInt32BE(0), 13)
  assert.equal(ihdr.toString('ascii', 4, 8), 'IHDR')
  assert.equal(ihdr[16], 8, 'solo PNG 8-bit')
  assert.equal(ihdr[20], 0, 'solo PNG no entrelazado')
  const marca = Buffer.from('IDAT')
  const inicio = buf.indexOf(marca)
  assert.ok(inicio > 0, 'falta IDAT')
  assert.equal(buf.indexOf(marca, inicio + 4), -1, 'solo un IDAT')
  const len = buf.readUInt32BE(inicio - 4)
  return {
    ancho: ihdr.readUInt32BE(8),
    alto: ihdr.readUInt32BE(12),
    tipoColor: ihdr[17],
    datos: buf.subarray(inicio + 4, inicio + 4 + len),
  }
}

function canalesDe(tipoColor: number): number {
  assert.ok([2, 6].includes(tipoColor), 'solo RGB o RGBA')
  return tipoColor === 2 ? 3 : 4
}

function esAqua(r: number, g: number, b: number): boolean {
  // Aqua brillante del cubo (#30D9C4): verde y azul altos, verde claro
  // por encima del rojo. Sin ramas: los tres márgenes deben ser >= 0.
  return Math.min(g - 151, b - 141, g - r - 31) >= 0
}

function esLetra(r: number, g: number, b: number): boolean {
  // Verde oscuro de las letras GONPER (#014C4A): rojo bajo, verde y
  // azul medios. Sin ramas: los cinco márgenes deben ser >= 0.
  return Math.min(39 - r, g - 51, 109 - g, b - 51, 109 - b) >= 0
}

type PredicadoPixel = (r: number, g: number, b: number) => boolean

function contarFila(
  linea: Buffer,
  canales: number,
  predicado: PredicadoPixel,
): number {
  let n = 0
  for (let x = 0; x + canales <= linea.length; x += canales) {
    n += Number(predicado(linea[x], linea[x + 1], linea[x + 2]))
  }
  return n
}

function contarPixeles(buf: Buffer, predicado: PredicadoPixel): number {
  // Decodificador PNG mínimo para comprobar que el icono ES el logo y
  // no la G vieja ni solo el cubo: cuenta los pixeles que cumplen el
  // predicado (aqua del cubo, verde oscuro de las letras).
  const { ancho, alto, tipoColor, datos } = leerPng(buf)
  const canales = canalesDe(tipoColor)
  const crudo = inflateSync(datos)
  const paso = ancho * canales + 1
  let n = 0
  for (let y = 0; y < alto; y++) {
    assert.equal(crudo[y * paso], 0, 'solo filtro 0')
    n += contarFila(crudo.subarray(y * paso + 1, (y + 1) * paso), canales, predicado)
  }
  return n
}

function alfaEn(buf: Buffer, x: number, y: number): number {
  // Alfa del pixel (x, y): 0 = transparente. Línea recta, sin ramas.
  const { ancho, tipoColor, datos } = leerPng(buf)
  const canales = canalesDe(tipoColor)
  const crudo = inflateSync(datos)
  const paso = ancho * canales + 1
  return crudo[y * paso + 1 + x * canales + 3]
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

test('icono: los PNG de instalación existen, miden lo que dicen y son el logo GONPER', () => {
  pngValido(leer('../public/icon-192.png'), 192)
  pngValido(leer('../public/icon-512.png'), 512)
  pngValido(leer('../app/apple-icon.png'), 180)
  // El logo ocupa buena parte del icono: si casi no hay pixeles aqua
  // (el cubo) ni verde oscuro (las letras), el icono no es el logo
  // (es la G vieja o solo el cubo sin la palabra).
  const icono512 = leer('../public/icon-512.png')
  const aqua = contarPixeles(icono512, esAqua)
  assert.ok(aqua > 512 * 512 * 0.005, `el icono 512 casi no tiene aqua: ${aqua} px`)
  const letra = contarPixeles(icono512, esLetra)
  assert.ok(letra > 5000, `el icono 512 casi no tiene letras: ${letra} px`)
})

test('icono: el logo va SIN FONDO (transparente, como el logo original)', () => {
  // Las esquinas quedan fuera de la palabra: si no son transparentes,
  // el icono trae fondo (blanco) y no es el logo sin fondo de Alex.
  const icono512 = leer('../public/icon-512.png')
  assert.equal(leerPng(icono512).tipoColor, 6, 'el icono 512 debe ser RGBA')
  assert.equal(alfaEn(icono512, 0, 0), 0, 'la esquina debe ser transparente')
  assert.equal(alfaEn(icono512, 511, 0), 0, 'la esquina debe ser transparente')
  assert.equal(alfaEn(icono512, 0, 511), 0, 'la esquina debe ser transparente')
  assert.equal(alfaEn(icono512, 511, 511), 0, 'la esquina debe ser transparente')
  assert.equal(
    leerPng(leer('../public/icon-192.png')).tipoColor,
    6,
    'el icono 192 debe ser RGBA',
  )
  assert.equal(
    leerPng(leer('../app/apple-icon.png')).tipoColor,
    6,
    'el apple-icon debe ser RGBA',
  )
})
