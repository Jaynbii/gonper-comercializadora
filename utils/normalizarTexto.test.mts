// `normalizarTexto` vive en su propio módulo (re-revisión Fase 1,
// 2026-12-04, Regla 10): es un utilitario genérico de texto que
// usan Clientes, Proveedores, Inventario y el cotejo, así que no
// pertenece al módulo del cotejo (`filtroCotejo.ts`).
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { normalizarTexto, quitarAcentos } from './normalizarTexto.ts'

function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('normalizarTexto: ignora mayúsculas y acentos', () => {
  assert.equal(normalizarTexto('Jabón C/9 KG'), 'jabon c/9 kg')
  assert.equal(normalizarTexto('  ART0022 '), 'art0022')
  // Casos que usan los buscadores de Clientes, Proveedores e
  // Inventario (Fase 1, 2026-12-04): la ñ se vuelve n, la diéresis
  // se quita, el vacío queda vacío y lo ya normalizado no cambia.
  assert.equal(normalizarTexto('Niño'), 'nino')
  assert.equal(normalizarTexto('Álvaro Matus'), 'alvaro matus')
  assert.equal(normalizarTexto('Güero'), 'guero')
  assert.equal(normalizarTexto(''), '')
  assert.equal(normalizarTexto('gonper'), 'gonper')
})

test('quitarAcentos: solo quita diacríticos, sin tocar mayúsculas', () => {
  assert.equal(quitarAcentos('Álvaro Matus'), 'Alvaro Matus')
  assert.equal(quitarAcentos('Güero'), 'Guero')
  assert.equal(quitarAcentos('Niño'), 'Nino')
  assert.equal(quitarAcentos('Jabón C/9 KG'), 'Jabon C/9 KG')
  assert.equal(quitarAcentos(''), '')
})

test('quitarAcentos: la primitiva compartida sustituye a sinAcentos', () => {
  // Fase 2, 2026-12-04 (Regla 4): el `normalize('NFD')` + regex
  // estaba copiado en 4 sitios. `sinAcentos` (requisicion.ts) era
  // exactamente esta primitiva; `normalizarUnidad` y
  // `limpiarParaBusqueda` la usan dentro de su propio flujo
  // (MAYÚSCULAS+alias, y quitar conectores/símbolos) y conservan
  // su nombre y su comportamiento.
  assert.ok(
    !fuente('./requisicion.ts').includes('function sinAcentos('),
    'requisicion.ts conserva su sinAcentos local',
  )
  assert.ok(
    fuente('./unidades.ts').includes('quitarAcentos('),
    'unidades.ts no usa quitarAcentos',
  )
  assert.ok(
    fuente('./vincularProductos.ts').includes('quitarAcentos('),
    'vincularProductos.ts no usa quitarAcentos',
  )
})
