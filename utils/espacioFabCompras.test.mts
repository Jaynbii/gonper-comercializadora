// El botón flotante global (+) tapa el campo «Cantidad a pedir» de
// la última tarjeta en Compras / Sugerencias (Alex, 2026-12-08,
// captura con «Bolsas negras jumbo de 25 Kg, Cantidad a pedir
// 51.5»): el FAB mide 56 px (h-14) y su borde inferior está a 66 px
// (barra inferior) + 1 rem (16 px) del borde inferior = 82 px, así
// que su borde superior queda a 138 px. El <main> del layout solo
// da pb-28 (112 px), así que los últimos 26 px del contenido quedan
// debajo del botón. La lista de Sugerencias lleva su propio
// espaciado inferior en móvil (48 px: 112 + 48 = 160 px > 138 px,
// 22 px de aire) para que la última tarjeta suba por encima del FAB;
// en escritorio no cambia nada (md:pb-0).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const cliente = readFileSync(
  'app/(dashboard)/compras/ComprasClient.tsx',
  'utf8',
)
const fab = readFileSync('components/ui/Fab.tsx', 'utf8')

test('la lista de Sugerencias deja espacio inferior para el botón flotante en móvil', () => {
  const inicio = cliente.indexOf("{tab === 'sugerencias' && (")
  const fin = cliente.indexOf("{tab === 'ordenes' && (", inicio)
  const sugerencias = cliente.slice(inicio, fin)

  assert.ok(
    sugerencias.includes(
      'ref={porRequisicionRef} className="mt-4 scroll-mt-4 pb-12 md:pb-0"',
    ),
  )
})

test('la geometría del FAB de la que depende ese espacio no cambió', () => {
  // h-14 (56 px) de alto y borde inferior a 66 px + 1 rem del borde
  // inferior: el borde superior queda a 138 px. Si esto cambia, el
  // pb-12 de Sugerencias hay que recalcularlo.
  assert.ok(fab.includes('h-14'))
  assert.ok(
    fab.includes(
      'calc(66px + env(safe-area-inset-bottom) + 1rem + ${desplazamiento}px)',
    ),
  )
})
