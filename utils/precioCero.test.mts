import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { esPrecioValido } from './precioValido.ts'

// Precio 0 incoherente (Fase 3, hallazgo n.º 1; Fase 4 lo unifica):
// guardarPrecio aceptaba 0 (solo rechazaba < 0), el formulario de
// agregar no validaba nada y el de huecos ya exigía > 0, mientras
// detectarHuecos exige > 0 — así que un precio editado a 0
// reaparecía como hueco "sin precio". El criterio único es
// esPrecioValido (mayor a 0) en los tres caminos del cliente y en
// las dos acciones del servidor.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('precio 0: el validador es la única fuente del criterio', () => {
  assert.equal(esPrecioValido(0), false)
  assert.equal(esPrecioValido(1), true)
})

test('precio 0: los tres caminos del cliente usan esPrecioValido', () => {
  const src = fuente('../app/(dashboard)/proveedores/ProveedoresClient.tsx')
  // Editar precio (guardarPrecio): antes `precio < 0`.
  assert.ok(src.includes('esPrecioValido(precio)'), 'guardarPrecio no usa el validador')
  // Agregar producto (handleAddProducto): antes no validaba nada.
  assert.ok(
    src.includes('esPrecioValido(parseFloat(nuevoPrecio))'),
    'handleAddProducto no valida el precio antes de llamar al servidor',
  )
  // El criterio viejo ya no existe en el archivo: ningún camino
  // acepta 0 ni rechaza solo lo negativo.
  assert.ok(!src.includes('precio < 0'), 'queda un camino que acepta el 0')
  assert.ok(!src.includes('precio <= 0'), 'queda un chequeo viejo en línea')
})

test('precio 0: las dos acciones del servidor rechazan el 0', () => {
  const src = fuente('../app/(dashboard)/proveedores/actions.ts')
  assert.ok(src.includes('esPrecioValido(precio)'), 'asignarPrecioAProducto no valida')
  assert.ok(src.includes('esPrecioValido(nuevoPrecio)'), 'actualizarPrecioProducto no valida')
  assert.ok(
    src.includes('El precio debe ser mayor a 0.'),
    'el servidor no explica por qué rechaza el precio',
  )
})
