// `normalizarTexto` vive en su propio módulo (re-revisión Fase 1,
// 2026-12-04, Regla 10): es un utilitario genérico de texto que
// usan Clientes, Proveedores, Inventario y el cotejo, así que no
// pertenece al módulo del cotejo (`filtroCotejo.ts`).
import test from 'node:test'
import assert from 'node:assert/strict'

import { normalizarTexto } from './normalizarTexto.ts'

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
