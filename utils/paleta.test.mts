import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Paleta Tropical Aqua (Alex, 2026-11-29: «ponle tropical aqua bro»):
// la paleta vive en app/globals.css (@theme) y este test la fija con
// números, no con palabras: qué acento ordenó Alex y que cada par
// texto/fondo pase WCAG AA (4.5) para leerse en el teléfono en el almacén.
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')

function token(nombre: string): string {
  const m = css.match(new RegExp(`--color-gonper-${nombre}:\\s*(#[0-9a-fA-F]{6})`))
  assert.ok(m, `falta el token --color-gonper-${nombre} en globals.css`)
  return m[1].toLowerCase()
}

function luminancia(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(1 + i, 3 + i), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contraste(a: string, b: string): number {
  const [hi, lo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('paleta: el acento es Tropical Aqua ordenado por Alex', () => {
  assert.equal(token('primary'), '#34dcc7')
  assert.equal(token('primary-hover'), '#2cc9b4')
  assert.equal(token('on-primary'), '#004d4d')
  assert.equal(token('success'), '#007e7a')
  assert.equal(token('bg'), '#e8fffb')
})

test('paleta: texto oscuro sobre el acento pasa WCAG AA (4.5)', () => {
  assert.ok(contraste(token('on-primary'), token('primary')) >= 4.5)
  assert.ok(contraste(token('on-primary'), token('primary-hover')) >= 4.5)
  assert.ok(contraste(token('on-primary'), token('primary-light')) >= 4.5)
})

test('paleta: el éxito se lee sobre blanco y sobre su fondo claro', () => {
  assert.ok(contraste(token('success'), '#ffffff') >= 4.5)
  assert.ok(contraste(token('success'), token('success-bg')) >= 4.5)
})

test('paleta: el hover es más profundo que el acento y el fondo sigue claro', () => {
  assert.ok(luminancia(token('primary-hover')) < luminancia(token('primary')))
  assert.ok(luminancia(token('bg')) > 0.8)
})

test('paleta: naranja de urgente y rojo de error no se tocan', () => {
  assert.equal(token('warning'), '#c2410c')
  assert.equal(token('danger'), '#a33b2b')
})

test('paleta: la sombra del botón flotante es aqua, no queda lima', () => {
  // La sombra del FAB era un rgba fijo con el lima viejo (#7BB601 =
  // rgb 123,182,1) y no pasaba por los tokens: el cambio de paleta no
  // la tocó. Si vuelve a aparecer el lima aquí, el botón se ve verde
  // en producción aunque todo lo demás sea aqua.
  const fab = readFileSync(
    new URL('../components/ui/Fab.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(!fab.includes('rgba(123,182,1'), 'la sombra del FAB sigue lima')
  assert.ok(
    fab.includes('rgba(52,220,199'),
    'la sombra del FAB debe ser aqua #34DCC7',
  )
})
