// Pines de fuente de los 3 ajustes del 9 dic 2026 (Alex): (1) datos
// frescos de proyección tras editar — la página y el modal/PDF no
// pueden usar props congelados; (2) nombre de PDF editable; (3) el
// botón Exportar PDF de Compras no puede quedar pegado a lo de abajo
// a 390 px. Son pines de fuente porque el comportamiento (navegador,
// Supabase) no se puede ejecutar con node --test; siguen el patrón
// de utils/espacioFabCompras.test.mts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const accionesOrdenes = readFileSync(
  'app/(dashboard)/ordenes/actions.ts',
  'utf8',
)
const paginaDashboard = readFileSync('app/(dashboard)/page.tsx', 'utf8')
const accionesComunes = readFileSync(
  'app/(dashboard)/accionesComunes.ts',
  'utf8',
)
const faltantesStat = readFileSync(
  'app/(dashboard)/FaltantesStat.tsx',
  'utf8',
)
const clienteCompras = readFileSync(
  'app/(dashboard)/compras/ComprasClient.tsx',
  'utf8',
)
const faltantesPdf = readFileSync('utils/faltantesPdf.ts', 'utf8')

test('editarItemsOrden revalida también el dashboard (/) al guardar', () => {
  // Sin esto, editar una requisición deja el dashboard con la
  // proyección vieja (Alex, 9 dic 2026: el PDF salía con números
  // viejos aunque la edición sí se había guardado).
  const inicio = accionesOrdenes.indexOf(
    'export async function editarItemsOrden(',
  )
  const cuerpo = accionesOrdenes.slice(inicio)
  assert.ok(cuerpo.includes("revalidatePath('/')"))
})

test('la proyección se calcula en un solo lugar (helper compartido)', () => {
  // La fórmula no puede vivir dos veces: page.tsx la toma del helper
  // y la acción fresca también; si alguien vuelve a inlinear el
  // agregado, este pin lo cacha.
  assert.ok(paginaDashboard.includes('calcularProyeccionDemanda'))
  assert.ok(!paginaDashboard.includes('demandaPorProducto'))
})

test('la acción de proyección fresca usa el mismo helper', () => {
  assert.ok(accionesComunes.includes('obtenerProyeccionFresca'))
  assert.ok(accionesComunes.includes('armarProyeccionFresca'))
  // El armado (nulos incluidos) vive en lo puro y testeable, no en
  // la acción: así la acción queda como envoltorio fino y la fórmula
  // sigue en un solo lugar.
  const helper = readFileSync('utils/proyeccionDemanda.ts', 'utf8')
  assert.ok(helper.includes('armarProyeccionFresca'))
  assert.ok(helper.includes('calcularProyeccionDemanda'))
})

test('el modal de proyección pide datos frescos al abrirse y al exportar', () => {
  assert.ok(faltantesStat.includes('obtenerProyeccionFresca'))
  assert.ok(faltantesStat.includes('abrirModal'))
})

test('el nombre del PDF de proyección es editable en el modal', () => {
  assert.ok(faltantesStat.includes('normalizarNombreArchivoPdf'))
  assert.ok(faltantesStat.includes('nombre-pdf-proyeccion'))
})

test('el nombre del PDF de faltantes es editable en Compras', () => {
  assert.ok(clienteCompras.includes('normalizarNombreArchivoPdf'))
  assert.ok(clienteCompras.includes('nombre-pdf-faltantes'))
})

test('el encabezado de Sugerencias deja espacio debajo del botón Exportar PDF', () => {
  // A 390 px el botón es el último del encabezado en columna y la
  // cuadrícula de tarjetas no tiene margen superior: sin este mb-4
  // el botón queda pegado (0 px) a la primera tarjeta (Alex, 9 dic
  // 2026). En escritorio no cambia nada: colapsa con el mt-5 de la
  // tabla y quedan los mismos 20 px.
  assert.ok(
    clienteCompras.includes(
      'sm:items-center sm:justify-between mb-4',
    ),
  )
})

test('el aviso de selección también deja espacio debajo', () => {
  // El mismo hueco debajo del aviso amarillo cuando hay selección:
  // sin margen, el aviso queda pegado a la primera tarjeta.
  assert.ok(
    clienteCompras.includes(
      'mt-3 mb-4 flex flex-col gap-2 rounded-[6px] border border-gonper-warning-border',
    ),
  )
})

test('el PDF de proyección acepta nombre de archivo y lleva unidad y totales', () => {
  assert.ok(faltantesPdf.includes('nombreArchivo?: string'))
  assert.ok(faltantesPdf.includes('calcularTotalesProyeccion'))
  assert.ok(faltantesPdf.includes("'Unidad'"))
})
