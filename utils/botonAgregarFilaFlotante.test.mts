// «Agregar fila» en el modal de revisión (Alex, 2026-12-08): con
// listas largas el botón quedaba al final del contenido y había que
// subir y bajar para agregar filas. Ahora vive en el pie del Modal,
// fuera del área con scroll: siempre visible mientras se revisa, sin
// tapar filas ni el confirmar. El pie es hermano flex del cuerpo con
// scroll (no sticky ni fixed): el diálogo limita la altura
// (max-height en .modal-panel) y solo el cuerpo desplaza, así que el
// pie no se mueve al hacer scroll ni al agregar filas.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const boton = readFileSync(
  'app/(dashboard)/ordenes/ProcesarPdfButton.tsx',
  'utf8',
)
const modal = readFileSync('components/ui/Modal.tsx', 'utf8')

function footerDelModal(src: string): string {
  const inicio = src.indexOf('footer={')
  const fin = src.indexOf('<div className="px-4 py-4 sm:px-5">', inicio)
  return src.slice(inicio, fin)
}

test('«Agregar fila» vive en el pie del modal, no en el cuerpo con scroll', () => {
  const footer = footerDelModal(boton)
  assert.ok(footer.includes('Agregar fila'))
  assert.ok(footer.includes('onClick={() => agregarFila()}'))

  const cuerpo = boton.slice(
    boton.indexOf('<div className="px-4 py-4 sm:px-5">'),
  )
  assert.equal(cuerpo.includes('Agregar fila'), false)

  assert.equal(boton.split('Agregar fila').length - 1, 1)
})

test('el pie del Modal va después del cuerpo con scroll (por eso no se mueve)', () => {
  assert.ok(
    modal.indexOf('overflow-y-auto') < modal.indexOf('{footer && ('),
  )
  assert.ok(modal.includes('min-h-0 flex-1 overflow-y-auto'))
})
