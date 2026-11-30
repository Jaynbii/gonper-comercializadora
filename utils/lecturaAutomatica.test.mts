import test from 'node:test'
import assert from 'node:assert/strict'

import { debeLeerAutomaticamente } from './lecturaAutomatica.ts'

// Lectura automática (Alex, 2026-11-29): su jefe no entendía el paso
// manual "Leer archivo" — al subir la foto o el PDF, la lectura tiene
// que arrancar sola. La decisión vive aquí, no en el componente, para
// poder probarla sin montar React.
test('lectura automática: arranca en la tarjeta grande con archivo nuevo', () => {
  assert.equal(
    debeLeerAutomaticamente({
      grande: true,
      pdfPath: 'requisiciones/REQ-0026.pdf',
      yaLeidos: new Set(),
    }),
    true,
  )
})

test('lectura automática: nunca arranca en la variante compacta de la lista', () => {
  assert.equal(
    debeLeerAutomaticamente({
      grande: false,
      pdfPath: 'requisiciones/REQ-0026.pdf',
      yaLeidos: new Set(),
    }),
    false,
  )
})

test('lectura automática: no repite un archivo ya leído en la sesión', () => {
  assert.equal(
    debeLeerAutomaticamente({
      grande: true,
      pdfPath: 'requisiciones/REQ-0026.pdf',
      yaLeidos: new Set(['requisiciones/REQ-0026.pdf']),
    }),
    false,
  )
})

test('lectura automática: sin archivo no hay nada que leer', () => {
  assert.equal(
    debeLeerAutomaticamente({ grande: true, pdfPath: '', yaLeidos: new Set() }),
    false,
  )
  assert.equal(
    debeLeerAutomaticamente({
      grande: true,
      pdfPath: '   ',
      yaLeidos: new Set(),
    }),
    false,
  )
})
