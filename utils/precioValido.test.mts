import test from 'node:test'
import assert from 'node:assert/strict'

import { esPrecioValido } from './precioValido.ts'

// Un precio solo es válido si es mayor a 0: el mismo criterio que
// detectarHuecos usa para decidir si un producto "tiene precio"
// (Fase 4, hallazgo Fase 3 n.º 1). Antes cada camino tenía su
// propio criterio y el 0 se colaba por dos de ellos.
test('esPrecioValido: 0 no es precio', () => {
  assert.equal(esPrecioValido(0), false)
  assert.equal(esPrecioValido(-1), false)
  assert.equal(esPrecioValido(-0.5), false)
})

test('esPrecioValido: no numérico no es precio', () => {
  assert.equal(esPrecioValido(NaN), false)
  assert.equal(esPrecioValido(Infinity), false)
  assert.equal(esPrecioValido(-Infinity), false)
})

test('esPrecioValido: cualquier positivo vale, aunque sea centavos', () => {
  assert.equal(esPrecioValido(0.01), true)
  assert.equal(esPrecioValido(1), true)
  assert.equal(esPrecioValido(133.88), true)
})
