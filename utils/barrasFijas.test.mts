import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Barras fijas (Alex, 2026-11-30, captura de Inventario): «esos menús
// con sus filtros deben estar fijos mientras se escrolea, en todas las
// ventanas». El patrón ya existía en Requisiciones y Compras — la barra
// queda pegada arriba al bajar, con fondo sólido para que la lista pase
// por debajo sin verse a través. <main> es el contenedor con scroll,
// así que el sticky es contra él (top negativo compensa su padding).
// Este test fija el patrón con texto, no con palabras: cada ventana
// con buscador/filtros tiene la barra pegada.
const BARRA =
  'sticky top-[-1.5rem] z-20 -mx-5 bg-gonper-bg px-5 pb-3 pt-4 md:-mx-8 md:top-[-2rem] md:px-8'

function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('barras: Inventario tiene buscador y filtros fijos al bajar', () => {
  const src = fuente('../app/(dashboard)/inventario/InventoryClient.tsx')
  assert.ok(src.includes(BARRA), 'Inventario no tiene la barra fija')
  assert.ok(src.includes('Buscar por nombre o SKU'))
  assert.ok(src.includes('Filtrar por stock'))
  assert.ok(src.includes('Filtrar por categoría'))
})

test('barras: Clientes tiene el buscador fijo al bajar', () => {
  const src = fuente('../app/(dashboard)/clientes/ClientesClient.tsx')
  assert.ok(src.includes(BARRA), 'Clientes no tiene la barra fija')
  assert.ok(src.includes('Buscar cliente o contacto'))
})

test('barras: Proveedores tiene el buscador fijo al bajar', () => {
  const src = fuente('../app/(dashboard)/proveedores/ProveedoresClient.tsx')
  assert.ok(src.includes(BARRA), 'Proveedores no tiene la barra fija')
  assert.ok(src.includes('Buscar proveedor'))
})

test('barras: Requisiciones y Compras siguen con su barra fija', () => {
  // Regresión: estas dos ya eran fijas desde 2026-11-25/26; si alguien
  // las toca, este test lo cacha antes de que Alex lo vea en el teléfono.
  assert.ok(
    fuente('../app/(dashboard)/ordenes/ListaRequisiciones.tsx').includes(BARRA),
    'Requisiciones perdió su barra fija',
  )
  assert.ok(
    fuente('../app/(dashboard)/compras/ComprasClient.tsx').includes(BARRA),
    'Compras perdió su barra fija',
  )
})
