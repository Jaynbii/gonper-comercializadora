import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Paleta Azul Petróleo (Alex, 2026-11-30, opción C; antes Tropical Aqua,
// que Alex rechazó en main 30 nov: «el aqua no se aprecia bien» — el
// aqua #34DCC7 contra blanco da 1.72 de contraste, el botón salía
// pálido): la paleta vive en app/globals.css (@theme) y este test la fija
// con números, no con palabras: qué acento ordenó Alex y que cada par
// texto/fondo pase WCAG AA (4.5) para leerse en el teléfono en el almacén.
// Fondo BLANCO Y GRIS por orden de Alex (bg #F2F2F2, tarjetas blancas),
// nada de fondo azul. El texto sobre el acento ahora es BLANCO (el
// petróleo es oscuro); primary-light solo tiñe, nunca lleva texto blanco.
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

test('paleta: el acento es Azul Petróleo ordenado por Alex', () => {
  assert.equal(token('primary'), '#0e7490')
  assert.equal(token('primary-hover'), '#155e75')
  assert.equal(token('primary-deep'), '#0b4a5c')
  assert.equal(token('on-primary'), '#ffffff')
  assert.equal(token('success'), '#15803d')
  assert.equal(token('bg'), '#f2f2f2')
  assert.equal(token('surface-muted'), '#ededed')
})

test('paleta: texto blanco sobre el acento pasa WCAG AA (4.5)', () => {
  assert.ok(contraste(token('on-primary'), token('primary')) >= 4.5)
  assert.ok(contraste(token('on-primary'), token('primary-hover')) >= 4.5)
  assert.ok(contraste(token('on-primary'), token('primary-deep')) >= 4.5)
})

test('paleta: el éxito se lee sobre blanco y sobre su fondo claro', () => {
  assert.ok(contraste(token('success'), '#ffffff') >= 4.5)
  assert.ok(contraste(token('success'), token('success-bg')) >= 4.5)
})

test('paleta: el hover es más profundo que el acento y el fondo sigue claro', () => {
  assert.ok(luminancia(token('primary-hover')) < luminancia(token('primary')))
  assert.ok(luminancia(token('primary-deep')) < luminancia(token('primary-hover')))
  assert.ok(luminancia(token('bg')) > 0.8)
})

test('paleta: el botón primario degrada de oscuro a más oscuro', () => {
  // Con texto blanco, el degradado ya no puede arrancar en el tono
  // claro (primary-light da 1.45 contra blanco): va de acento a hover
  // y al pasar el cursor de hover a profundo.
  assert.ok(
    css.includes(
      'linear-gradient(135deg, var(--color-gonper-primary), var(--color-gonper-primary-hover))',
    ),
    'el botón debe degradar de acento a hover',
  )
  assert.ok(
    css.includes(
      'linear-gradient(135deg, var(--color-gonper-primary-hover), var(--color-gonper-primary-deep))',
    ),
    'el hover del botón debe degradar a profundo',
  )
})

test('paleta: naranja de urgente y rojo de error no se tocan', () => {
  assert.equal(token('warning'), '#c2410c')
  assert.equal(token('danger'), '#a33b2b')
})

test('paleta: la sombra del botón flotante es petróleo, no queda aqua ni lima', () => {
  // La sombra del FAB era un rgba fijo y no pasaba por los tokens: el
  // cambio de paleta no la tocó. Si vuelve a aparecer el aqua o el lima
  // aquí, el botón se ve de otro color en producción aunque todo lo
  // demás sea petróleo.
  const fab = readFileSync(
    new URL('../components/ui/Fab.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(!fab.includes('rgba(123,182,1'), 'la sombra del FAB sigue lima')
  assert.ok(!fab.includes('rgba(52,220,199'), 'la sombra del FAB sigue aqua')
  assert.ok(
    fab.includes('rgba(14,116,144'),
    'la sombra del FAB debe ser petróleo #0E7490',
  )
})
