import test from 'node:test'
import assert from 'node:assert/strict'

import {
  calcularFaltantePorOrden,
  calcularFaltantesConStockRepartido,
  consolidarFaltantesSeleccionados,
  calcularEnCamino,
  sumarEnCaminoDeOrdenes,
  restantePorRecibir,
  proveedorSugerido,
  agruparCompraPorProveedor,
  filtrarCompraSeleccionada,
  esMismaCompra,
  agruparComprasPorRequisicion,
  resumenCarpetaCompras,
  construirItemsRecepcion,
  puedeEliminarOrdenCompra,
} from './faltantesPorOrden.ts'

const productos = new Map([
  [
    'prod-papel',
    {
      id: 'prod-papel',
      nombre: 'Papel para manos',
      sku: 'ART0001',
      unidadMedida: 'CAJA',
      stockActual: 6,
    },
  ],
  [
    'prod-jabon',
    {
      id: 'prod-jabon',
      nombre: 'Jabón líquido',
      sku: 'ART0002',
      unidadMedida: 'GALON',
      stockActual: 0,
    },
  ],
])

const precios = new Map([
  [
    'prod-papel',
    [
      { proveedorId: 'prov-a', proveedorNombre: 'Papel Oro', precioUnitario: 100 },
      { proveedorId: 'prov-b', proveedorNombre: 'MazLimpio', precioUnitario: 80 },
    ],
  ],
])

test('preserva el surtido parcial: piden 10, hay 6, faltan 4', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'ORD-1',
    clienteNombre: 'Ingresos',
    estado: 'PENDIENTE',
    createdAt: '2026-11-05',
    items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
  })

  assert.equal(orden.porcentajeSurtible, 60)
  assert.equal(orden.faltantes.length, 1)
  assert.equal(orden.faltantes[0].faltante, 4)
  assert.equal(orden.faltantes[0].pendiente, 10)
  // Proveedor sugerido: el más barato con precio registrado.
  assert.equal(orden.faltantes[0].proveedorSugerido?.proveedorNombre, 'MazLimpio')
  assert.equal(orden.costoEstimadoTotal, 320)
  assert.equal(orden.tieneSinPrecio, false)
})

test('sin precio registrado no inventa proveedor ni costo', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'ORD-1',
    clienteNombre: 'Ingresos',
    estado: 'PENDIENTE',
    createdAt: '2026-11-05',
    items: [{ productoId: 'prod-jabon', cantidadSolicitada: 5, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
  })

  assert.equal(orden.faltantes[0].proveedorSugerido, null)
  assert.equal(orden.faltantes[0].costoEstimado, null)
  assert.equal(orden.costoEstimadoTotal, 0)
  assert.equal(orden.tieneSinPrecio, true)
  assert.equal(orden.porcentajeSurtible, 0)
})

test('una orden ya cubierta no tiene faltantes y queda al 100%', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'ORD-1',
    clienteNombre: 'Ingresos',
    estado: 'PENDIENTE',
    createdAt: '2026-11-05',
    items: [{ productoId: 'prod-papel', cantidadSolicitada: 6, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
  })

  assert.deepEqual(orden.faltantes, [])
  assert.equal(orden.porcentajeSurtible, 100)
})

test('al consolidar dos órdenes el stock se descuenta una sola vez', () => {
  const consolidado = consolidarFaltantesSeleccionados({
    ordenes: [
      { items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }] },
      { items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }] },
    ],
    productos,
  })

  // Demanda 20 - stock 6 = 14, no 4 + 4 = 8.
  assert.deepEqual(consolidado, [{ productoId: 'prod-papel', faltante: 14 }])
})

test('agruparCompraPorProveedor junta por proveedor y aparta los sin precio', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'REQ-0001',
    clienteNombre: 'Ingresos',
    estado: 'PENDIENTE',
    createdAt: '2026-11-05',
    items: [
      { productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 },
      { productoId: 'prod-jabon', cantidadSolicitada: 5, cantidadSurtida: 0 },
    ],
    productos,
    preciosPorProducto: precios,
  })

  const { grupos, sinPrecio } = agruparCompraPorProveedor(orden.faltantes)

  // Papel: faltan 4 a $80 de MazLimpio. Jabón: sin precio.
  assert.equal(grupos.length, 1)
  assert.equal(grupos[0].proveedorNombre, 'MazLimpio')
  assert.equal(grupos[0].subtotal, 320)
  assert.deepEqual(grupos[0].items, [
    {
      productoId: 'prod-papel',
      nombre: 'Papel para manos',
      cantidad: 4,
      precioUnitario: 80,
      subtotal: 320,
    },
  ])
  assert.deepEqual(sinPrecio, [
    { productoId: 'prod-jabon', nombre: 'Jabón líquido', cantidad: 5 },
  ])
})

test('agruparCompraPorProveedor con todo sin precio no genera grupos', () => {
  const { grupos, sinPrecio } = agruparCompraPorProveedor([
    {
      productoId: 'prod-jabon',
      nombre: 'Jabón líquido',
      sku: 'ART0002',
      unidadMedida: 'GALON',
      cantidadSolicitada: 5,
      cantidadSurtida: 0,
      pendiente: 5,
      enStock: 0,
      faltante: 5,
      enCamino: 0,
      proveedorSugerido: null,
      costoEstimado: null,
    },
  ])
  assert.deepEqual(grupos, [])
  assert.equal(sinPrecio.length, 1)
})

test('proveedorSugerido ignora precios en cero y elige el más barato', () => {
  assert.equal(
    proveedorSugerido([
      { proveedorId: 'a', proveedorNombre: 'A', precioUnitario: 0 },
      { proveedorId: 'b', proveedorNombre: 'B', precioUnitario: 50 },
      { proveedorId: 'c', proveedorNombre: 'C', precioUnitario: 40 },
    ])?.proveedorNombre,
    'C',
  )
  assert.equal(proveedorSugerido([]), null)
})

test('esMismaCompra: mismos artículos en distinto orden es duplicado', () => {
  assert.equal(
    esMismaCompra(
      [
        { productoId: 'a', cantidad: 10 },
        { productoId: 'b', cantidad: 5 },
      ],
      [
        { productoId: 'b', cantidad: 5 },
        { productoId: 'a', cantidad: 10 },
      ],
    ),
    true,
  )
  // Distinta cantidad: no es la misma compra.
  assert.equal(
    esMismaCompra(
      [{ productoId: 'a', cantidad: 10 }],
      [{ productoId: 'a', cantidad: 9 }],
    ),
    false,
  )
  // Distinto producto: no es la misma compra.
  assert.equal(
    esMismaCompra(
      [{ productoId: 'a', cantidad: 10 }],
      [{ productoId: 'c', cantidad: 10 }],
    ),
    false,
  )
  // Sin artículos no se considera duplicado.
  assert.equal(esMismaCompra([], []), false)
})

test('agruparComprasPorRequisicion: un grupo por requisición y "Sin requisición" al final', () => {
  const req3 = { id: 'r3', folio: 'REQ-0003', clienteNombre: 'Aseo Urbano' }
  const req2 = { id: 'r2', folio: 'REQ-0002', clienteNombre: 'Capta' }
  const grupos = agruparComprasPorRequisicion([
    { id: 'c1', requisicion: req3 },
    { id: 'c2', requisicion: null },
    { id: 'c3', requisicion: req3 },
    { id: 'c4', requisicion: req2 },
    { id: 'c5' },
  ])
  assert.deepEqual(
    grupos.map((g) => g.requisicion?.folio ?? null),
    ['REQ-0003', 'REQ-0002', null],
  )
  assert.deepEqual(
    grupos.map((g) => g.ordenes.map((o) => o.id)),
    [['c1', 'c3'], ['c4'], ['c2', 'c5']],
  )
})

test('resumenCarpetaCompras: 4 o menos se ven todas y el total es la suma', () => {
  const resumen = resumenCarpetaCompras([
    { id: 'c1', total_estimado: 340 },
    { id: 'c2', total_estimado: '233' },
    { id: 'c3', total_estimado: 460 },
  ])
  assert.equal(resumen.totalEstimado, 1033)
  assert.deepEqual(
    resumen.visibles.map((o) => o.id),
    ['c1', 'c2', 'c3'],
  )
  assert.equal(resumen.restantes, 0)
})

test('resumenCarpetaCompras: con más de 4 se ven 3 y el resto va en "+N"', () => {
  const ordenes = Array.from({ length: 21 }, (_, i) => ({
    id: `c${i + 1}`,
    total_estimado: 100,
  }))
  const resumen = resumenCarpetaCompras(ordenes)
  assert.equal(resumen.totalEstimado, 2100)
  assert.deepEqual(
    resumen.visibles.map((o) => o.id),
    ['c1', 'c2', 'c3'],
  )
  assert.equal(resumen.restantes, 18)
})

test('resumenCarpetaCompras: sin órdenes el total es 0', () => {
  const resumen = resumenCarpetaCompras([])
  assert.equal(resumen.totalEstimado, 0)
  assert.deepEqual(resumen.visibles, [])
  assert.equal(resumen.restantes, 0)
})

test('agruparComprasPorRequisicion: sin compras sin vínculo no hay carpeta "Sin requisición"', () => {
  const req3 = { id: 'r3', folio: 'REQ-0003', clienteNombre: 'Aseo Urbano' }
  // Si Alex borra las 21 compras viejas sin requisición, el grupo
  // no existe y la carpeta no se muestra (no queda una carpeta vacía).
  const grupos = agruparComprasPorRequisicion([
    { id: 'c1', requisicion: req3 },
    { id: 'c2', requisicion: req3 },
  ])
  assert.deepEqual(
    grupos.map((g) => g.requisicion?.folio ?? null),
    ['REQ-0003'],
  )
  assert.equal(grupos.every((g) => g.ordenes.length > 0), true)
})

test('construirItemsRecepcion: recibe por lo solicitado, solo artículos de la orden generada', () => {
  const generados = [
    { id: 'item-1', producto_id: 'a', cantidad_solicitada: 10 },
    { id: 'item-2', producto_id: 'b', cantidad_solicitada: 5 },
  ]
  assert.deepEqual(
    construirItemsRecepcion(generados, [
      { productoId: 'a', cantidad: 10 },
      { productoId: 'b', cantidad: 5 },
    ]),
    [
      { id: 'item-1', producto_id: 'a', cantidad_recibida: 10 },
      { id: 'item-2', producto_id: 'b', cantidad_recibida: 5 },
    ],
  )
  // Sin el ítem generado no se recibe nada (no se inventa un id).
  assert.deepEqual(
    construirItemsRecepcion(generados, [{ productoId: 'z', cantidad: 3 }]),
    [],
  )
  // Cantidad 0 o negativa no se recibe.
  assert.deepEqual(
    construirItemsRecepcion(generados, [
      { productoId: 'a', cantidad: 0 },
      { productoId: 'b', cantidad: -2 },
    ]),
    [],
  )
  // Sin ítems generados no hay nada que recibir.
  assert.deepEqual(
    construirItemsRecepcion([], [{ productoId: 'a', cantidad: 10 }]),
    [],
  )
})

test('puedeEliminarOrdenCompra: solo admin y solo si está Pendiente', () => {
  // Admin + Pendiente: es el único caso que muestra la opción.
  assert.equal(puedeEliminarOrdenCompra('PENDIENTE', true), true)
  // Una Recibida no se borra: el stock ya subió y borrarla no lo bajaría.
  assert.equal(puedeEliminarOrdenCompra('RECIBIDA', true), false)
  // Un no-admin no la ve, aunque esté Pendiente (el servidor vuelve a comprobarlo).
  assert.equal(puedeEliminarOrdenCompra('PENDIENTE', false), false)
  assert.equal(puedeEliminarOrdenCompra('RECIBIDA', false), false)
  // Otros estados tampoco se pueden eliminar.
  assert.equal(puedeEliminarOrdenCompra('CANCELADA', true), false)
})

// Compra parcial por checkboxes (Alex, 2026-11-20): del diálogo de
// compra de una requisición solo salen los artículos marcados.
const gruposCompra = [
  {
    proveedorId: 'prov-a',
    proveedorNombre: 'Grupo Mach',
    items: [
      { productoId: 'prod-1', nombre: 'Papel', cantidad: 10, precioUnitario: 300, subtotal: 3000 },
      { productoId: 'prod-2', nombre: 'Jabón', cantidad: 2, precioUnitario: 204, subtotal: 408 },
    ],
    subtotal: 3408,
  },
  {
    proveedorId: 'prov-b',
    proveedorNombre: "Sam's",
    items: [
      { productoId: 'prod-3', nombre: 'Cloro', cantidad: 4, precioUnitario: 180, subtotal: 720 },
    ],
    subtotal: 720,
  },
]

test('compra parcial: solo los artículos marcados, con subtotales recalculados', () => {
  const visibles = filtrarCompraSeleccionada(
    gruposCompra,
    new Set(['prod-1', 'prod-3']),
  )
  assert.equal(visibles.length, 2)
  assert.equal(visibles[0].items.length, 1)
  assert.equal(visibles[0].items[0].productoId, 'prod-1')
  assert.equal(visibles[0].subtotal, 3000)
  assert.equal(visibles[1].subtotal, 720)
})

test('compra parcial: el grupo sin nada marcado desaparece', () => {
  const visibles = filtrarCompraSeleccionada(
    gruposCompra,
    new Set(['prod-3']),
  )
  assert.equal(visibles.length, 1)
  assert.equal(visibles[0].proveedorId, 'prov-b')
})

test('compra parcial: sin nada marcado no queda ningún grupo', () => {
  assert.deepEqual(filtrarCompraSeleccionada(gruposCompra, new Set()), [])
})

test('compra parcial: con todo marcado los grupos quedan iguales', () => {
  const visibles = filtrarCompraSeleccionada(
    gruposCompra,
    new Set(['prod-1', 'prod-2', 'prod-3']),
  )
  assert.equal(visibles.length, 2)
  assert.equal(visibles[0].subtotal, 3408)
  assert.equal(visibles[1].subtotal, 720)
})

// Reparto de stock por antigüedad (Alex, 2026-11-23): caso real de
// producción — Escoba de espigas reforzadas, pedían 86 entre 4
// requisiciones y había 70 en stock. Antes, las 4 tarjetas decían
// faltante 0; con el reparto faltan 16 en total, igual que en General.
const productosEscoba = new Map([
  [
    'prod-escoba',
    {
      id: 'prod-escoba',
      nombre: 'Escoba de espigas reforzadas',
      sku: 'ART0002',
      unidadMedida: 'PIEZA',
      stockActual: 70,
    },
  ],
])

const preciosEscoba = new Map([
  [
    'prod-escoba',
    [{ proveedorId: 'prov-maz', proveedorNombre: 'MazLimpio', precioUnitario: 63 }],
  ],
])

const ordenesEscoba = (cantidades: number[]) =>
  cantidades.map((cantidad, i) => ({
    ordenId: `ord-${i + 1}`,
    folio: `REQ-000${i + 1}`,
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: `2026-11-1${i}`,
    items: [
      { productoId: 'prod-escoba', cantidadSolicitada: cantidad, cantidadSurtida: 0 },
    ],
  }))

test('reparto: la más antigua se surte con el stock y las siguientes compran lo que falta (caso escoba 86/70)', () => {
  const resultados = calcularFaltantesConStockRepartido({
    ordenes: ordenesEscoba([5, 5, 70, 6]),
    productos: productosEscoba,
    preciosPorProducto: preciosEscoba,
  })

  assert.equal(resultados.length, 4)
  // Las dos primeras se cubren con stock; la tercera solo alcanza a
  // surtir 60 de 70 y la cuarta ya no tiene stock.
  assert.equal(resultados[0].faltantes.length, 0)
  assert.equal(resultados[1].faltantes.length, 0)
  assert.equal(resultados[2].faltantes.length, 1)
  assert.equal(resultados[2].faltantes[0].faltante, 10)
  assert.equal(resultados[2].faltantes[0].enStock, 60)
  assert.equal(resultados[2].costoEstimadoTotal, 630)
  assert.equal(resultados[2].porcentajeSurtible, 86)
  assert.equal(resultados[3].faltantes.length, 1)
  assert.equal(resultados[3].faltantes[0].faltante, 6)
  assert.equal(resultados[3].faltantes[0].enStock, 0)
  assert.equal(resultados[3].costoEstimadoTotal, 378)
  assert.equal(resultados[3].porcentajeSurtible, 0)
  // Lo que toma cada una del stock: 5 + 5 + 60 + 0 = 70, todo el stock.
  assert.deepEqual(resultados[0].consumoStock, [
    { productoId: 'prod-escoba', cantidad: 5 },
  ])
  assert.deepEqual(resultados[1].consumoStock, [
    { productoId: 'prod-escoba', cantidad: 5 },
  ])
  assert.deepEqual(resultados[2].consumoStock, [
    { productoId: 'prod-escoba', cantidad: 60 },
  ])
  assert.deepEqual(resultados[3].consumoStock, [])
})

test('reparto: la suma de los faltantes por tarjeta cuadra con el consolidado', () => {
  const resultados = calcularFaltantesConStockRepartido({
    ordenes: ordenesEscoba([5, 5, 70, 6]),
    productos: productosEscoba,
    preciosPorProducto: preciosEscoba,
  })
  const suma = resultados.reduce(
    (acc, r) => acc + r.faltantes.reduce((a, f) => a + f.faltante, 0),
    0,
  )
  // Total pedido 86 − stock 70 = 16, igual que en la vista General.
  assert.equal(suma, 16)
})

test('reparto: el stock cubre a todas, nadie compra', () => {
  const conStock = new Map([
    [
      'prod-escoba',
      {
        id: 'prod-escoba',
        nombre: 'Escoba de espigas reforzadas',
        sku: 'ART0002',
        unidadMedida: 'PIEZA',
        stockActual: 100,
      },
    ],
  ])
  const resultados = calcularFaltantesConStockRepartido({
    ordenes: ordenesEscoba([5, 5, 70, 6]),
    productos: conStock,
    preciosPorProducto: preciosEscoba,
  })
  assert.deepEqual(
    resultados.map((r) => r.faltantes.length),
    [0, 0, 0, 0],
  )
})

test('reparto: sin stock, cada una compra todo lo pendiente', () => {
  const sinStock = new Map([
    [
      'prod-escoba',
      {
        id: 'prod-escoba',
        nombre: 'Escoba de espigas reforzadas',
        sku: 'ART0002',
        unidadMedida: 'PIEZA',
        stockActual: 0,
      },
    ],
  ])
  const resultados = calcularFaltantesConStockRepartido({
    ordenes: ordenesEscoba([5, 5, 70, 6]),
    productos: sinStock,
    preciosPorProducto: preciosEscoba,
  })
  assert.deepEqual(
    resultados.map((r) => r.faltantes[0]?.faltante),
    [5, 5, 70, 6],
  )
})

test('reparto: lo ya surtido no se vuelve a comprar ni consume stock', () => {
  const conPocoStock = new Map([
    [
      'prod-escoba',
      {
        id: 'prod-escoba',
        nombre: 'Escoba de espigas reforzadas',
        sku: 'ART0002',
        unidadMedida: 'PIEZA',
        stockActual: 2,
      },
    ],
  ])
  const resultados = calcularFaltantesConStockRepartido({
    ordenes: [
      {
        ordenId: 'ord-1',
        folio: 'REQ-0001',
        clienteNombre: 'Cliente',
        estado: 'PARCIAL',
        createdAt: '2026-11-10',
        items: [
          { productoId: 'prod-escoba', cantidadSolicitada: 10, cantidadSurtida: 6 },
        ],
      },
      {
        ordenId: 'ord-2',
        folio: 'REQ-0002',
        clienteNombre: 'Cliente',
        estado: 'PENDIENTE',
        createdAt: '2026-11-11',
        items: [
          { productoId: 'prod-escoba', cantidadSolicitada: 10, cantidadSurtida: 0 },
        ],
      },
    ],
    productos: conPocoStock,
    preciosPorProducto: preciosEscoba,
  })
  // Primera: pendiente 4, surte 2 con stock, faltan 2.
  assert.equal(resultados[0].faltantes[0].pendiente, 4)
  assert.equal(resultados[0].faltantes[0].faltante, 2)
  assert.deepEqual(resultados[0].consumoStock, [
    { productoId: 'prod-escoba', cantidad: 2 },
  ])
  // Segunda: ya no queda stock, faltan las 10.
  assert.equal(resultados[1].faltantes[0].faltante, 10)
  assert.deepEqual(resultados[1].consumoStock, [])
})

test('reparto: demanda conserva el stock completo para el consolidado de la selección', () => {
  const resultados = calcularFaltantesConStockRepartido({
    ordenes: ordenesEscoba([5, 5, 70, 6]),
    productos: productosEscoba,
    preciosPorProducto: preciosEscoba,
  })
  // Aunque la cuarta ya no vio stock en su turno, su demanda sigue
  // diciendo 70: el consolidado de la selección lo descuenta una
  // sola vez de la suma de pendientes, no del restante.
  for (const r of resultados) {
    assert.equal(r.demanda.length, 1)
    assert.equal(r.demanda[0].enStock, 70)
  }
  assert.equal(resultados[2].demanda[0].pendiente, 70)
})

test('stockDisponible limita lo que se puede surtir sin tocar demanda.enStock', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'REQ-0001',
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: '2026-11-10',
    items: [
      { productoId: 'prod-escoba', cantidadSolicitada: 70, cantidadSurtida: 0 },
    ],
    productos: productosEscoba,
    preciosPorProducto: preciosEscoba,
    stockDisponible: new Map([['prod-escoba', 60]]),
  })
  assert.equal(orden.faltantes[0].faltante, 10)
  assert.equal(orden.faltantes[0].enStock, 60)
  assert.equal(orden.demanda[0].enStock, 70)
  assert.deepEqual(orden.consumoStock, [
    { productoId: 'prod-escoba', cantidad: 60 },
  ])
  assert.equal(orden.porcentajeSurtible, 86)
})

// Doble inventario (Alex, 2026-12-01: 3 Pinol y 4 Cloro de más): el
// faltante no descontaba lo ya pedido en órdenes de compra PENDIENTE,
// así que la tarjeta seguía mostrando «faltan X» después de comprar y
// al comprar otra vez el inventario subía doble al recibir. Lo «en
// camino» (solicitada − recibida en órdenes PENDIENTE) se resta del
// faltante y se muestra en la tarjeta, para no volver a comprar lo
// que ya viene.
test('restantePorRecibir: lo que falta por llegar, nunca negativo', () => {
  assert.equal(restantePorRecibir(10, 3), 7)
  assert.equal(restantePorRecibir(10, 10), 0)
  assert.equal(restantePorRecibir(5, 8), 0)
  assert.equal(restantePorRecibir(10, 0), 10)
})

test('calcularEnCamino: solo órdenes PENDIENTE, por requisición y en total', () => {
  const resultado = calcularEnCamino([
    {
      requisitionId: 'req-1',
      estado: 'PENDIENTE',
      items: [
        { productoId: 'prod-papel', cantidadSolicitada: 10, cantidadRecibida: 3 },
        { productoId: 'prod-jabon', cantidadSolicitada: 4, cantidadRecibida: 4 },
        { productoId: '', cantidadSolicitada: 5, cantidadRecibida: 0 },
      ],
    },
    {
      requisitionId: 'req-1',
      estado: 'RECIBIDA',
      items: [
        { productoId: 'prod-papel', cantidadSolicitada: 99, cantidadRecibida: 0 },
      ],
    },
    {
      requisitionId: null,
      estado: 'PENDIENTE',
      items: [
        { productoId: 'prod-papel', cantidadSolicitada: 5, cantidadRecibida: 0 },
      ],
    },
    {
      requisitionId: 'req-1',
      estado: 'PENDIENTE',
      items: [
        { productoId: 'prod-papel', cantidadSolicitada: 2, cantidadRecibida: 0 },
      ],
    },
  ])
  assert.equal(resultado.porRequisicion.get('req-1')?.get('prod-papel'), 9)
  assert.equal(resultado.porRequisicion.get('req-1')?.get('prod-jabon'), undefined)
  assert.equal(resultado.total.get('prod-papel'), 14)
  assert.equal(resultado.total.get('prod-jabon'), undefined)
  assert.equal(resultado.total.get(''), undefined)
})

test('en camino cubre el faltante: piden 10, hay 6, vienen 4, faltan 0', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'REQ-0001',
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: '2026-11-10',
    items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
    enCamino: new Map([['prod-papel', 4]]),
  })
  assert.equal(orden.faltantes.length, 0)
  assert.equal(orden.enCaminoTotal, 4)
  // Lo en camino no es surtible todavía: el % no lo cuenta.
  assert.equal(orden.porcentajeSurtible, 60)
})

test('en camino parcial: piden 10, hay 6, vienen 2, faltan 2', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'REQ-0001',
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: '2026-11-10',
    items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
    enCamino: new Map([['prod-papel', 2]]),
  })
  assert.equal(orden.faltantes.length, 1)
  assert.equal(orden.faltantes[0].faltante, 2)
  assert.equal(orden.faltantes[0].enCamino, 2)
  assert.equal(orden.enCaminoTotal, 2)
})

test('en camino mayor que el faltante no deja faltante negativo', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'REQ-0001',
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: '2026-11-10',
    items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
    enCamino: new Map([['prod-papel', 99]]),
  })
  assert.equal(orden.faltantes.length, 0)
  assert.equal(orden.enCaminoTotal, 4)
})

test('reparto con en camino: solo la requisición vinculada descuenta lo suyo', () => {
  const resultados = calcularFaltantesConStockRepartido({
    ordenes: [
      {
        ordenId: 'ord-vieja',
        folio: 'REQ-0001',
        clienteNombre: 'Cliente',
        estado: 'PENDIENTE',
        createdAt: '2026-11-01',
        items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
      },
      {
        ordenId: 'ord-nueva',
        folio: 'REQ-0002',
        clienteNombre: 'Cliente',
        estado: 'PENDIENTE',
        createdAt: '2026-11-02',
        items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
      },
    ],
    productos,
    preciosPorProducto: precios,
    enCaminoPorOrden: new Map([
      ['ord-vieja', new Map([['prod-papel', 4]])],
    ]),
  })
  assert.equal(resultados[0].faltantes.length, 0)
  assert.equal(resultados[0].enCaminoTotal, 4)
  assert.equal(resultados[1].faltantes[0].faltante, 10)
  assert.equal(resultados[1].enCaminoTotal, 0)
})

test('consolidar con en camino: la selección descuenta lo que ya viene', () => {
  const resultado = consolidarFaltantesSeleccionados({
    ordenes: [
      { items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }] },
    ],
    productos,
    enCamino: new Map([['prod-papel', 2]]),
  })
  assert.deepEqual(resultado, [{ productoId: 'prod-papel', faltante: 2 }])
  const cubierto = consolidarFaltantesSeleccionados({
    ordenes: [
      { items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }] },
    ],
    productos,
    enCamino: new Map([['prod-papel', 4]]),
  })
  assert.deepEqual(cubierto, [])
})

test('artículo sin producto en el catálogo se salta sin romper el cálculo', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'REQ-0001',
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: '2026-11-10',
    items: [
      { productoId: 'prod-fantasma', cantidadSolicitada: 5, cantidadSurtida: 0 },
      { productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 },
    ],
    productos,
    preciosPorProducto: precios,
  })
  assert.equal(orden.faltantes.length, 1)
  assert.equal(orden.faltantes[0].productoId, 'prod-papel')
})

test('en camino por producto queda expuesto para la selección de Compras', () => {
  const orden = calcularFaltantePorOrden({
    ordenId: 'ord-1',
    folio: 'REQ-0001',
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: '2026-11-10',
    items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
    enCamino: new Map([['prod-papel', 4]]),
  })
  assert.deepEqual(orden.enCaminoPorProducto, [
    { productoId: 'prod-papel', cantidad: 4 },
  ])
  const sinCamino = calcularFaltantePorOrden({
    ordenId: 'ord-2',
    folio: 'REQ-0002',
    clienteNombre: 'Cliente',
    estado: 'PENDIENTE',
    createdAt: '2026-11-10',
    items: [{ productoId: 'prod-papel', cantidadSolicitada: 10, cantidadSurtida: 0 }],
    productos,
    preciosPorProducto: precios,
  })
  assert.deepEqual(sinCamino.enCaminoPorProducto, [])
})

test('sumarEnCaminoDeOrdenes junta lo en camino de las requisiciones elegidas', () => {
  const total = sumarEnCaminoDeOrdenes([
    { enCaminoPorProducto: [{ productoId: 'prod-papel', cantidad: 4 }] },
    {
      enCaminoPorProducto: [
        { productoId: 'prod-papel', cantidad: 2 },
        { productoId: 'prod-jabon', cantidad: 3 },
      ],
    },
    { enCaminoPorProducto: [] },
  ])
  assert.equal(total.get('prod-papel'), 6)
  assert.equal(total.get('prod-jabon'), 3)
  assert.equal(total.size, 2)
})

test('sumarEnCaminoDeOrdenes: requisición sin desglose se toma como 0, no truena', () => {
  const total = sumarEnCaminoDeOrdenes([
    { enCaminoPorProducto: [{ productoId: 'prod-papel', cantidad: 4 }] },
    {},
  ])
  assert.equal(total.get('prod-papel'), 4)
  assert.equal(total.size, 1)
})
