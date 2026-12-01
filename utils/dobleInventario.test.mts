import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Doble inventario (Alex, 2026-12-01: 3 Pinol y 4 Cloro de más).
// Los huecos se fijan con texto, no con palabras: cada pin es una
// línea que, si alguien la quita, vuelve a abrir el hueco por el que
// el inventario subía doble.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('recibir: el modal pre-llena lo que falta por llegar, no el total pedido', () => {
  const src = fuente('../app/(dashboard)/compras/ComprasClient.tsx')
  assert.ok(
    src.includes('restantePorRecibir(Number(item.cantidad_solicitada)'),
    'Recibir sigue pre-llenando la cantidad total pedida',
  )
  assert.ok(
    !src.includes('inicial[item.id] = Number(item.cantidad_solicitada)'),
    'Quedó el pre-llenado viejo con el total pedido',
  )
})

test('recibir: el servidor no recibe una orden que ya no está pendiente', () => {
  const src = fuente('../app/(dashboard)/compras/actions.ts')
  const fn = src.slice(src.indexOf('export async function recibirMercancia'))
  assert.ok(
    fn.includes('leerEstadoOrden(supabase, ordenCompraId)'),
    'No lee el estado de la orden antes de recibir',
  )
  assert.ok(fn.includes("!== 'PENDIENTE'"), 'No verifica que la orden siga pendiente')
  assert.ok(
    fn.indexOf("!== 'PENDIENTE'") < fn.indexOf("rpc('recibir_mercancia'"),
    'La verificación de pendiente debe ir antes de llamar a la RPC',
  )
})

test('inventario: editar el stock a mano deja un movimiento de ajuste', () => {
  const src = fuente('../app/(dashboard)/inventario/actions.ts')
  assert.ok(src.includes('movimientos_inventario'), 'La edición manual no registra movimiento')
  assert.ok(src.includes("'AJUSTE'"), 'El movimiento de ajuste no usa el tipo AJUSTE')
  assert.ok(src.includes("'ENTRADA'"), 'El stock inicial al crear no registra su entrada')
})

test('compras: el faltante descuenta lo que ya viene en camino', () => {
  const src = fuente('../app/(dashboard)/compras/page.tsx')
  assert.ok(src.includes('calcularEnCamino'), 'La página no calcula lo en camino')
  assert.ok(src.includes('enCaminoPorOrden'), 'La página no pasa lo en camino al cálculo')
})
