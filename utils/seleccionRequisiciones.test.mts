import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Selección de 2 o más requisiciones en Compras (Alex, 2026-12-04):
// la función ya existía («Elegir para comprar» en cada tarjeta) pero
// con tope de 2, y el faltante consolidado de la selección NO
// descontaba lo que ya viene en camino — pedía comprar de más. Ahora
// se pueden elegir 2 o más sin tope y el consolidado descuenta lo en
// camino vinculado a las elegidas, igual que la vista General.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('selección: sin tope de 2 requisiciones', () => {
  const src = fuente('../app/(dashboard)/compras/ComprasClient.tsx')
  assert.ok(
    !src.includes('prev.length >= 2'),
    'ComprasClient sigue con el tope de 2 requisiciones seleccionadas',
  )
  assert.ok(
    !src.includes('Solo puedes elegir hasta 2'),
    'ComprasClient sigue mostrando el mensaje del tope de 2',
  )
})

test('selección: el aviso muestra cuántas van, no un «2» fijo', () => {
  const src = fuente('../app/(dashboard)/compras/ComprasClient.tsx')
  assert.ok(
    !src.includes("'2 requisiciones seleccionadas'"),
    'el aviso sigue diciendo «2 requisiciones seleccionadas» con más de 2 elegidas',
  )
  assert.ok(
    src.includes('ordenesSeleccionadas.length} requisiciones seleccionadas'),
    'el aviso no muestra el número real de requisiciones seleccionadas',
  )
})

test('selección: el consolidado descuenta lo en camino de las elegidas', () => {
  const src = fuente('../app/(dashboard)/compras/ComprasClient.tsx')
  assert.ok(
    src.includes('sumarEnCaminoDeOrdenes(seleccionadas)'),
    'el consolidado no suma lo en camino de las requisiciones seleccionadas',
  )
  assert.ok(
    src.includes('enCamino: enCaminoSeleccionado'),
    'el consolidado no recibe lo en camino de la selección',
  )
})
