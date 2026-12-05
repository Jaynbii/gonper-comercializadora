import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nombreCliente } from './nombreCliente.ts'

// `nombreCliente` unificado (Fase 2, 2026-12-04): el helper de
// `utils/nombreCliente.ts` acepta un fallback opcional y trata la
// entrada como `unknown` (la versión del dashboard). Los dos
// `nombreCliente` locales de CompletasStat y DashboardView (idénticos
// entre sí, 1.00 en el dryer) desaparecen; los llamadores de
// Requisiciones usan el fallback por defecto.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('nombreCliente: objeto y arreglo como antes', () => {
  assert.equal(nombreCliente({ nombre: 'Mercado Cuauhtémoc' }), 'Mercado Cuauhtémoc')
  assert.equal(
    nombreCliente([{ nombre: 'Aseo Urbano' }, { nombre: 'Otro' }]),
    'Aseo Urbano',
  )
})

test('nombreCliente: sin cliente o arreglo vacío', () => {
  assert.equal(nombreCliente(null), 'Cliente desconocido')
  assert.equal(nombreCliente([]), 'Cliente desconocido')
})

test('nombreCliente: fallback opcional (dashboard)', () => {
  assert.equal(nombreCliente(null, 'Cliente sin asignar'), 'Cliente sin asignar')
  assert.equal(nombreCliente([], 'Cliente sin asignar'), 'Cliente sin asignar')
  assert.equal(
    nombreCliente({ nombre: 'Mercado' }, 'Cliente sin asignar'),
    'Mercado',
  )
})

test('nombreCliente: entrada no-objeto o sin nombre usa el fallback', () => {
  assert.equal(nombreCliente('texto', 'Cliente sin asignar'), 'Cliente sin asignar')
  assert.equal(nombreCliente(42, 'Cliente sin asignar'), 'Cliente sin asignar')
  assert.equal(nombreCliente({}, 'Cliente sin asignar'), 'Cliente sin asignar')
  assert.equal(
    nombreCliente({ nombre: '' }, 'Cliente sin asignar'),
    'Cliente sin asignar',
  )
  assert.equal(nombreCliente(undefined, 'Cliente sin asignar'), 'Cliente sin asignar')
})

test('nombreCliente: CompletasStat y DashboardView usan el compartido', () => {
  for (const ruta of [
    '../app/(dashboard)/CompletasStat.tsx',
    '../app/(dashboard)/DashboardView.tsx',
  ]) {
    const src = fuente(ruta)
    assert.ok(!src.includes('function nombreCliente('), `${ruta} conserva su nombreCliente local`)
    assert.ok(src.includes("from '@/utils/nombreCliente'"), `${ruta} no importa el compartido`)
  }
})
