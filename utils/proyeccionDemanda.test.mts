// Proyección de demanda del dashboard (Alex, 2026-12-09): la fórmula
// vive en un solo lugar (utils/proyeccionDemanda.ts) y la usan tanto
// la página como la acción que refresca el modal/PDF. Requerido es lo
// que falta por surtir (solicitada − surtida), no el total pedido;
// el stock descuenta el faltante, que no baja de cero; solo entran
// las requisiciones activas (la consulta ya filtra PENDIENTE/PARCIAL).
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  armarProyeccionFresca,
  calcularProyeccionDemanda,
} from './proyeccionDemanda.ts'

test('pendiente es solicitada menos surtida en una parcial', () => {
  const filas = calcularProyeccionDemanda(
    [{ id: 'p1', nombre: 'Escoba', sku: 'ART0001', stock_actual: 0, unidad_medida: 'PIEZA' }],
    [
      {
        id: 'o1',
        estado: 'PARCIAL',
        orden_items: [{ cantidad_solicitada: 10, cantidad_surtida: 6, producto_id: 'p1' }],
      },
    ],
  )
  assert.equal(filas.length, 1)
  assert.equal(filas[0].requerido, 4)
  assert.equal(filas[0].faltante, 4)
})

test('renglón totalmente surtido no aporta demanda y el producto sin demanda no aparece', () => {
  const filas = calcularProyeccionDemanda(
    [
      { id: 'p1', nombre: 'Escoba', sku: 'ART0001', stock_actual: 0, unidad_medida: 'PIEZA' },
      { id: 'p2', nombre: 'Cloro', sku: 'ART0002', stock_actual: 0, unidad_medida: 'PORRON' },
    ],
    [
      {
        id: 'o1',
        estado: 'PARCIAL',
        orden_items: [
          { cantidad_solicitada: 6, cantidad_surtida: 6, producto_id: 'p1' },
          { cantidad_solicitada: 2, cantidad_surtida: 0, producto_id: 'p2' },
        ],
      },
    ],
  )
  assert.deepEqual(
    filas.map((f) => f.sku),
    ['ART0002'],
  )
  assert.equal(filas[0].requerido, 2)
})

test('el stock descuenta el faltante y el faltante no baja de cero', () => {
  const filas = calcularProyeccionDemanda(
    [
      { id: 'p1', nombre: 'Papel', sku: 'ART0001', stock_actual: 8, unidad_medida: 'PIEZA' },
      { id: 'p2', nombre: 'Cloro', sku: 'ART0002', stock_actual: 2, unidad_medida: 'PORRON' },
    ],
    [
      {
        id: 'o1',
        estado: 'PENDIENTE',
        orden_items: [
          { cantidad_solicitada: 5, cantidad_surtida: 0, producto_id: 'p1' },
          { cantidad_solicitada: 5, cantidad_surtida: 0, producto_id: 'p2' },
        ],
      },
    ],
  )
  // Ordenado por faltante descendente: el de 3 primero, el cubierto después.
  assert.equal(filas[0].sku, 'ART0002')
  assert.equal(filas[0].faltante, 3)
  assert.equal(filas[1].sku, 'ART0001')
  assert.equal(filas[1].faltante, 0)
})

test('la unidad del producto viaja en cada fila (y null cuando no hay)', () => {
  const filas = calcularProyeccionDemanda(
    [
      { id: 'p1', nombre: 'Franela', sku: 'ART0001', stock_actual: 0, unidad_medida: 'METRO' },
      { id: 'p2', nombre: 'Escoba', sku: 'ART0002', stock_actual: 0, unidad_medida: null },
      // Texto vacío es un valor, no ausencia: se conserva tal cual
      // (caza el mutante `??` → `||`, que lo convertiría en null).
      { id: 'p3', nombre: 'Jabón', sku: 'ART0003', stock_actual: 0, unidad_medida: '' },
    ],
    [
      {
        id: 'o1',
        estado: 'PENDIENTE',
        orden_items: [
          { cantidad_solicitada: 2, cantidad_surtida: 0, producto_id: 'p1' },
          { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'p2' },
          { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'p3' },
        ],
      },
    ],
  )
  assert.equal(filas[0].unidad, 'METRO')
  assert.equal(filas[1].unidad, null)
  assert.equal(filas[2].unidad, '')
})

// Caso real del 9 dic 2026 (verificado en vivo contra las 6
// requisiciones activas): el PDF de proyección decía 14 productos y
// requerido total 84. Si la fórmula cambia, este test lo cacha.
const productos9dic = [
  { id: 'ART0005', nombre: 'Arañas metálicas reforzadas', sku: 'ART0005', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0007', nombre: 'Escoba De Plastico Abanico', sku: 'ART0007', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0002', nombre: 'Escoba de espigas reforzadas', sku: 'ART0002', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0029', nombre: 'Fibra Scotch Brite', sku: 'ART0029', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0010', nombre: 'Franela', sku: 'ART0010', stock_actual: 0, unidad_medida: 'METRO' },
  { id: 'ART0003', nombre: 'Recogedor de lamina reforzada', sku: 'ART0003', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0017', nombre: 'Jabón Liquido Para Manos', sku: 'ART0017', stock_actual: 0, unidad_medida: 'GALON' },
  { id: 'ART0042', nombre: 'Aromatizante Automatico', sku: 'ART0042', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0004', nombre: 'Bolsas negras jumbo de 25 Kg', sku: 'ART0004', stock_actual: 0, unidad_medida: 'BULTO' },
  { id: 'ART0019', nombre: 'Papel Para Manos En Rollo', sku: 'ART0019', stock_actual: 0, unidad_medida: 'CAJA' },
  { id: 'ART0009', nombre: 'Porrón de cloro de 20 litros', sku: 'ART0009', stock_actual: 0, unidad_medida: 'PORRON' },
  { id: 'ART0016', nombre: 'Porrón de pinol 20 litro', sku: 'ART0016', stock_actual: 0, unidad_medida: 'PORRON' },
  { id: 'ART0023', nombre: 'Jabon C/9 KG', sku: 'ART0023', stock_actual: 0, unidad_medida: 'BOLSA' },
  { id: 'ART0048', nombre: 'Papel Higienico C/96 Rollos', sku: 'ART0048', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0001', nombre: 'Cepillos de mango largo', sku: 'ART0001', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0047', nombre: 'Jalador De Agua', sku: 'ART0047', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0022', nombre: 'Porron aromatizante fabuloso', sku: 'ART0022', stock_actual: 0, unidad_medida: 'PORRON' },
  { id: 'ART0055', nombre: 'Papel Higienico', sku: 'ART0055', stock_actual: 0, unidad_medida: 'PAQUETE' },
  { id: 'ART0039', nombre: 'Escoba De Coco', sku: 'ART0039', stock_actual: 0, unidad_medida: 'PIEZA' },
  { id: 'ART0008', nombre: 'Trapeador de hilaza de 500 g', sku: 'ART0008', stock_actual: 0, unidad_medida: 'PIEZA' },
]

const ordenes9dic = [
  {
    id: 'REQ-0049',
    estado: 'PENDIENTE',
    orden_items: [
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0017' },
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0019' },
    ],
  },
  {
    id: 'REQ-0043',
    estado: 'PARCIAL',
    orden_items: [
      { cantidad_solicitada: 0.5, cantidad_surtida: 0.5, producto_id: 'ART0004' },
      { cantidad_solicitada: 6, cantidad_surtida: 6, producto_id: 'ART0002' },
      { cantidad_solicitada: 6, cantidad_surtida: 6, producto_id: 'ART0001' },
      { cantidad_solicitada: 6, cantidad_surtida: 6, producto_id: 'ART0047' },
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0023' },
      { cantidad_solicitada: 6, cantidad_surtida: 0, producto_id: 'ART0003' },
    ],
  },
  {
    id: 'REQ-0038',
    estado: 'PENDIENTE',
    orden_items: [
      { cantidad_solicitada: 2, cantidad_surtida: 0, producto_id: 'ART0042' },
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0017' },
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0019' },
    ],
  },
  {
    id: 'REQ-0035',
    estado: 'PARCIAL',
    orden_items: [
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0022' },
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0055' },
      { cantidad_solicitada: 6, cantidad_surtida: 6, producto_id: 'ART0039' },
      { cantidad_solicitada: 5, cantidad_surtida: 5, producto_id: 'ART0008' },
      { cantidad_solicitada: 5, cantidad_surtida: 5, producto_id: 'ART0039' },
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0016' },
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0004' },
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0023' },
      { cantidad_solicitada: 4, cantidad_surtida: 4, producto_id: 'ART0003' },
      { cantidad_solicitada: 15, cantidad_surtida: 0, producto_id: 'ART0005' },
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0009' },
    ],
  },
  {
    id: 'REQ-0034',
    estado: 'PENDIENTE',
    orden_items: [
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0009' },
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0016' },
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0048' },
      { cantidad_solicitada: 10, cantidad_surtida: 0, producto_id: 'ART0007' },
      { cantidad_solicitada: 10, cantidad_surtida: 0, producto_id: 'ART0002' },
      { cantidad_solicitada: 2, cantidad_surtida: 0, producto_id: 'ART0004' },
      { cantidad_solicitada: 10, cantidad_surtida: 0, producto_id: 'ART0010' },
      { cantidad_solicitada: 10, cantidad_surtida: 0, producto_id: 'ART0029' },
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0017' },
      { cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'ART0023' },
    ],
  },
  {
    id: 'REQ-0030',
    estado: 'PARCIAL',
    orden_items: [
      { cantidad_solicitada: 10, cantidad_surtida: 10, producto_id: 'ART0007' },
      { cantidad_solicitada: 10, cantidad_surtida: 10, producto_id: 'ART0002' },
      { cantidad_solicitada: 10, cantidad_surtida: 0, producto_id: 'ART0005' },
      { cantidad_solicitada: 5, cantidad_surtida: 5, producto_id: 'ART0039' },
      { cantidad_solicitada: 5, cantidad_surtida: 5, producto_id: 'ART0055' },
      { cantidad_solicitada: 3, cantidad_surtida: 3, producto_id: 'ART0022' },
      { cantidad_solicitada: 2, cantidad_surtida: 2, producto_id: 'ART0023' },
      { cantidad_solicitada: 0.5, cantidad_surtida: 0.5, producto_id: 'ART0004' },
    ],
  },
]

test('caso real 9 dic: las 6 requisiciones activas dan las 14 líneas del PDF (total 84)', () => {
  const filas = calcularProyeccionDemanda(productos9dic, ordenes9dic)
  assert.deepEqual(
    filas.map((f) => [f.sku, f.requerido, f.faltante]),
    [
      ['ART0005', 25, 25],
      ['ART0007', 10, 10],
      ['ART0002', 10, 10],
      ['ART0029', 10, 10],
      ['ART0010', 10, 10],
      ['ART0003', 6, 6],
      ['ART0017', 3, 3],
      ['ART0042', 2, 2],
      ['ART0004', 2, 2],
      ['ART0019', 2, 2],
      ['ART0009', 1, 1],
      ['ART0016', 1, 1],
      ['ART0023', 1, 1],
      ['ART0048', 1, 1],
    ],
  )
  assert.equal(
    filas.reduce((acc, f) => acc + f.requerido, 0),
    84,
  )
})

test('orden sin renglones (orden_items null) no aporta demanda', () => {
  const filas = calcularProyeccionDemanda(
    [{ id: 'p1', nombre: 'Escoba', sku: 'ART0001', stock_actual: 0, unidad_medida: 'PIEZA' }],
    [{ id: 'o1', estado: 'PENDIENTE', orden_items: null }],
  )
  assert.deepEqual(filas, [])
})

test('armarProyeccionFresca: sin filas devuelve proyección vacía y cero activas', () => {
  assert.deepEqual(armarProyeccionFresca(null, null), {
    proyeccion: [],
    ordenesActivas: 0,
  })
})

test('armarProyeccionFresca: cuenta las activas aunque no tengan faltante', () => {
  const { proyeccion, ordenesActivas } = armarProyeccionFresca(
    [{ id: 'p1', nombre: 'Escoba', sku: 'ART0001', stock_actual: 0, unidad_medida: 'PIEZA' }],
    [
      {
        id: 'o1',
        estado: 'PENDIENTE',
        orden_items: [{ cantidad_solicitada: 1, cantidad_surtida: 0, producto_id: 'p1' }],
      },
      { id: 'o2', estado: 'PARCIAL', orden_items: null },
    ],
  )
  assert.equal(ordenesActivas, 2)
  assert.equal(proyeccion.length, 1)
  assert.equal(proyeccion[0].requerido, 1)
})
