// "Elegir para comprar" en Compras: el control de selección es un
// botón con role="checkbox", NO un input nativo escondido (Alex,
// 2026-12-04). El input con clase "peer sr-only" (1 px, recortado)
// recibía el foco al tocarlo y Chrome desplazaba la página para
// mostrarlo: cada clic duplicaba el scrollTop y la vista aterrizaba
// en la zona blanca bajo el contenido, con el DOM intacto y la
// selección funcionando. Con un botón visible no hay nada escondido
// a lo que desplazar: el foco cae en el botón, que ya está a la vista.
// La palomita se sigue dibujando igual (ver .check-btn en globals.css).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const cliente = readFileSync(
  'app/(dashboard)/compras/ComprasClient.tsx',
  'utf8',
)
const css = readFileSync('app/globals.css', 'utf8')

function porOrdenCards(src: string): string {
  const inicio = src.indexOf('function PorOrdenCards(')
  const fin = src.indexOf('\nfunction RequisicionesPendientesCards(', inicio)
  return src.slice(inicio, fin)
}

test('Elegir para comprar es un botón role=checkbox, no un input escondido', () => {
  const porOrden = porOrdenCards(cliente)
  assert.ok(porOrden.includes('role="checkbox"'))
  assert.ok(porOrden.includes('aria-checked={seleccionada}'))
  assert.ok(porOrden.includes('onClick={() => onToggle(orden.ordenId)}'))
  assert.equal(porOrden.includes('type="checkbox"'), false)
  assert.equal(porOrden.includes('sr-only'), false)
})

test('La palomita del botón se dibuja desde su aria-checked (sin peer)', () => {
  assert.ok(css.includes('.check-btn[aria-checked="true"] .check-box'))
  assert.ok(
    css.includes('.check-btn[aria-checked="true"] .check-box svg path'),
  )
})
