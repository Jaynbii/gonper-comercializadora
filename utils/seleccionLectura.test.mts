import test from 'node:test'
import assert from 'node:assert/strict'

import { seleccionInicial } from './seleccionLectura.ts'

// Fix lectura (5 dic 2026): todas las filas detectadas empiezan
// seleccionadas, también las nuevas sin vincular. Antes solo se
// seleccionaban las que ya existían en BD y Confirmar solo guarda
// las seleccionadas, así que un artículo nuevo se perdía en silencio
// si el usuario confirmaba con prisa.
test('selecciona todas las filas detectadas, también las nuevas sin vincular', () => {
  const seleccion = seleccionInicial([
    { key: 'fila-0' },
    { key: 'fila-1' },
    { key: 'fila-2' },
  ])

  assert.deepEqual([...seleccion], ['fila-0', 'fila-1', 'fila-2'])
})

test('sin filas no selecciona nada', () => {
  assert.equal(seleccionInicial([]).size, 0)
})
