// Cálculo de faltantes por requisición de cliente (Gonper, Fase 1).
//
// Es código puro, sin Supabase ni Next.js, para poder probarlo con
// `node --test` sin base de datos.
//
// Reglas de negocio (no cambiar sin acordarlo con Alex):
// - El surtido parcial se preserva: si piden 10 y hay 6 en stock, se
//   surten 6 y el faltante es 4. Nada de todo-o-nada.
// - El faltante de un artículo es lo que queda por surtir después de
//   descontar lo ya surtido y lo que hay en stock:
//   pendiente = solicitada - surtida
//   aSurtir   = min(stock, pendiente)
//   faltante  = pendiente - aSurtir
// - El % que ya se puede surtir incluye lo ya surtido:
//   (surtida + aSurtir) / solicitada.
// - El proveedor sugerido es el más barato con precio registrado
//   (> 0) en producto_proveedores. Sin precio registrado, no se
//   inventa uno: el artículo queda como "sin precio".
// - Al consolidar varias órdenes, el stock se descuenta UNA sola vez:
//   faltanteConsolidado = max(0, suma(pendientes) - stock).
//   Sumar los faltantes por orden subestimaría la compra cuando dos
//   órdenes piden el mismo producto.

export type ItemDemanda = {
  productoId: string
  cantidadSolicitada: number
  cantidadSurtida?: number | null
}

export type ProductoStock = {
  id: string
  nombre: string
  sku: string
  unidadMedida: string | null
  stockActual: number
}

export type PrecioProveedor = {
  proveedorId: string
  proveedorNombre: string
  precioUnitario: number
}

export type FaltantePorOrdenItem = {
  productoId: string
  nombre: string
  sku: string
  unidadMedida: string | null
  cantidadSolicitada: number
  cantidadSurtida: number
  pendiente: number
  enStock: number
  faltante: number
  // Lo que ya viene en camino para este artículo (órdenes de compra
  // PENDIENTE vinculadas): se resta del faltante para no volver a
  // comprar lo que ya se pidió (doble inventario, Alex 2026-12-01).
  enCamino: number
  proveedorSugerido: PrecioProveedor | null
  costoEstimado: number | null
}

export type FaltantePorOrden = {
  ordenId: string
  folio: string
  clienteNombre: string
  estado: string
  createdAt: string
  porcentajeSurtible: number
  faltantes: FaltantePorOrdenItem[]
  costoEstimadoTotal: number
  tieneSinPrecio: boolean
  // Lo que esta requisición ya tiene en camino (órdenes de compra
  // PENDIENTE vinculadas, solicitada − recibida). No es surtible
  // todavía: solo explica por qué el faltante es menor de lo que
  // sería sin esas compras.
  enCaminoTotal: number
  // Lo en camino POR PRODUCTO de esta requisición (lo mismo que
  // enCaminoTotal, desglosado): la selección de varias
  // requisiciones en Compras suma estos desgloses para descontar lo
  // en camino del faltante consolidado, y no volver a comprar lo que
  // ya se pidió (doble inventario, Alex 2026-12-01).
  enCaminoPorProducto: { productoId: string; cantidad: number }[]
  // Demanda pendiente por producto (incluye artículos ya cubiertos),
  // para recalcular el consolidado de las órdenes seleccionadas
  // descontando el stock una sola vez.
  demanda: { productoId: string; pendiente: number; enStock: number }[]
  // Lo que esta requisición toma del stock (suma de lo que se surte
  // con stock por producto). Sirve para repartir el stock entre
  // requisiciones: lo que toma una ya no está para la siguiente.
  consumoStock: { productoId: string; cantidad: number }[]
}

// Devuelve el vínculo con el precio unitario positivo más bajo (proveedor sugerido para comprar), o null si ninguno tiene precio válido.
export function proveedorSugerido(
  precios: PrecioProveedor[],
): PrecioProveedor | null {
  const conPrecio = precios.filter(
    (p) => Number.isFinite(p.precioUnitario) && p.precioUnitario > 0,
  )
  if (conPrecio.length === 0) return null
  return conPrecio.reduce((mejor, actual) =>
    actual.precioUnitario < mejor.precioUnitario ? actual : mejor,
  )
}

// Número seguro para cantidades que llegan como texto o null desde
// Supabase: sin él, un NaN se propagaría por los Math.max y el
// faltante saldría NaN en vez de 0.
function aNumero(valor: unknown): number {
  return Number(valor) || 0
}

// Lo que falta por llegar de una orden de compra: solicitada menos
// recibida, nunca negativo. Es el pre-llenado correcto del modal de
// Recibir: antes se pre-llenaba la cantidad total pedida y al volver
// a recibir una orden parcial la RPC lo rechazaba con «supera lo
// solicitado» (la RPC acumula con tope y no duplica stock,
// auditada 2026-12-01), un error confuso para quien solo quería
// registrar lo que llegó. Con lo restante, el segundo recibo entra
// directo.
export function restantePorRecibir(
  cantidadSolicitada: number,
  cantidadRecibida: number,
): number {
  return Math.max(0, aNumero(cantidadSolicitada) - aNumero(cantidadRecibida))
}

// Suma una cantidad a un mapa por producto, creando la entrada si
// no existe. Existe para no repetir el get-or-0 en cada suma.
function sumarEnCamino(
  mapa: Map<string, number>,
  productoId: string,
  cantidad: number,
): void {
  mapa.set(productoId, (mapa.get(productoId) || 0) + cantidad)
}

// El mapa de lo en camino de una requisición, creándolo si no existe.
function mapaEnCamino(
  porRequisicion: Map<string, Map<string, number>>,
  requisitionId: string,
): Map<string, number> {
  let mapa = porRequisicion.get(requisitionId)
  if (!mapa) {
    mapa = new Map<string, number>()
    porRequisicion.set(requisitionId, mapa)
  }
  return mapa
}
// Aplica lo en camino a un faltante: nunca deja faltante negativo y
// devuelve cuánto se descontó, para mostrarlo en la tarjeta.
function descontarEnCamino(
  faltante: number,
  enCamino: number | undefined,
): { faltante: number; aplicado: number } {
  const camino = Number(enCamino) || 0
  const aplicado = Math.min(Math.max(0, faltante), Math.max(0, camino))
  return { faltante: Math.max(0, faltante - aplicado), aplicado }
}

export type OrdenCompraEnCamino = {
  requisitionId: string | null
  estado: string
  items: {
    productoId: string
    cantidadSolicitada: number
    cantidadRecibida: number
  }[]
}

export type EnCaminoCalculado = {
  porRequisicion: Map<string, Map<string, number>>
  total: Map<string, number>
}

// Lo que ya viene en camino por producto: solicitada menos recibida
// de las órdenes de compra PENDIENTE. Solo esas: una RECIBIDA ya
// subió el stock y no se vuelve a contar. Las órdenes sin
// requisición (vista General) suman al total pero no a ninguna
// requisición en particular.
export function calcularEnCamino(
  ordenesCompra: OrdenCompraEnCamino[],
): EnCaminoCalculado {
  const porRequisicion = new Map<string, Map<string, number>>()
  const total = new Map<string, number>()
  for (const orden of ordenesCompra) {
    if (orden.estado !== 'PENDIENTE') continue
    for (const item of orden.items) {
      const restante = restantePorRecibir(
        item.cantidadSolicitada,
        item.cantidadRecibida,
      )
      if (restante <= 0) continue
      if (!item.productoId) continue
      sumarEnCamino(total, item.productoId, restante)
      if (!orden.requisitionId) continue
      sumarEnCamino(
        mapaEnCamino(porRequisicion, orden.requisitionId),
        item.productoId,
        restante,
      )
    }
  }
  return { porRequisicion, total }
}

// Suma lo en camino por producto de varias requisiciones: la
// selección de Compras descuenta del consolidado solo lo vinculado
// a las requisiciones elegidas, no lo de otras ni lo de la vista
// General (que no tiene requisición). Lo que viene en camino no se
// vuelve a comprar. El desglose es opcional: si una requisición
// viene sin él (p. ej. datos de antes del cambio), se toma como 0
// en vez de romper la pantalla — la vista de Compras no puede
// quedarse en blanco por un dato incompleto (Alex, 2026-12-04).
export function sumarEnCaminoDeOrdenes(
  ordenes: {
    enCaminoPorProducto?: { productoId: string; cantidad: number }[]
  }[],
): Map<string, number> {
  const total = new Map<string, number>()
  for (const orden of ordenes) {
    for (const { productoId, cantidad } of orden.enCaminoPorProducto ?? []) {
      sumarEnCamino(total, productoId, cantidad)
    }
  }
  return total
}

// Un renglón del faltante: cuánto falta comprar de un artículo
// después de descontar lo surtible con stock y lo que ya viene en
// camino. Devuelve null si no hay nada que comprar de él, pero
// siempre dice cuánto se descontó por lo en camino: el total de la
// requisición lo necesita aunque el artículo ya no se liste (si
// todo lo cubre lo en camino, la tarjeta debe decir «en camino»
// en vez de «se puede surtir completa»).
type FaltanteItemConstruido = {
  item: FaltantePorOrdenItem | null
  enCaminoAplicado: number
}

function construirFaltanteItem(args: {
  producto: ProductoStock
  solicitada: number
  surtida: number
  pendiente: number
  aSurtir: number
  disponible: number
  enCamino: number | undefined
  preciosPorProducto: Map<string, PrecioProveedor[]>
}): FaltanteItemConstruido {
  const conCamino = descontarEnCamino(args.pendiente - args.aSurtir, args.enCamino)
  if (conCamino.faltante <= 0) {
    return { item: null, enCaminoAplicado: conCamino.aplicado }
  }
  const sugerido = proveedorSugerido(
    args.preciosPorProducto.get(args.producto.id) || [],
  )
  return {
    item: {
      productoId: args.producto.id,
      nombre: args.producto.nombre,
      sku: args.producto.sku,
      unidadMedida: args.producto.unidadMedida,
      cantidadSolicitada: args.solicitada,
      cantidadSurtida: args.surtida,
      pendiente: args.pendiente,
      enStock: args.disponible,
      faltante: conCamino.faltante,
      enCamino: conCamino.aplicado,
      proveedorSugerido: sugerido,
      costoEstimado: sugerido
        ? conCamino.faltante * sugerido.precioUnitario
        : null,
    },
    enCaminoAplicado: conCamino.aplicado,
  }
}

// % surtible de la requisición: lo surtido + lo que se puede surtir
// con stock, sobre lo solicitado. Sin artículos no hay nada que
// surtir: 100%.
function porcentajeSurtibleDe(
  solicitadoTotal: number,
  surtibleTotal: number,
): number {
  return solicitadoTotal > 0
    ? Math.round((surtibleTotal / solicitadoTotal) * 100)
    : 100
}

// Costo estimado total de lo que falta comprar y si algún artículo
// no tiene precio registrado (entonces el total es parcial).
function resumenCostos(faltantes: FaltantePorOrdenItem[]): {
  costoEstimadoTotal: number
  tieneSinPrecio: boolean
} {
  return {
    costoEstimadoTotal: faltantes.reduce(
      (acc, f) => acc + (f.costoEstimado ?? 0),
      0,
    ),
    tieneSinPrecio: faltantes.some((f) => f.costoEstimado === null),
  }
}

// Calcula por requisición cuánto se puede surtir con el stock actual y cuánto falta comprar, con proveedor sugerido (el más barato) y costo estimado; el stock se descuenta una sola vez entre artículos del mismo producto.
//
// `stockDisponible` (opcional) es el stock que le queda a ESTA
// requisición en su turno del reparto por antigüedad: si viene, lo
// que se surte con stock se calcula contra él y no contra el stock
// completo. `demanda[].enStock` SIEMPRE lleva el stock completo del
// producto, no el restante: el consolidado de la selección en
// Compras lo descuenta una sola vez de la suma de pendientes, y si
// llevara el restante lo restaría de menos y compraría de más.
export function calcularFaltantePorOrden(args: {
  ordenId: string
  folio: string
  clienteNombre: string
  estado: string
  createdAt: string
  items: ItemDemanda[]
  productos: Map<string, ProductoStock>
  preciosPorProducto: Map<string, PrecioProveedor[]>
  stockDisponible?: Map<string, number>
  // Lo que ya viene en camino para ESTA requisición (órdenes de
  // compra PENDIENTE vinculadas, solicitada − recibida): se resta
  // del faltante para no volver a comprar lo que ya se pidió. No
  // es surtible todavía: el % surtible no lo cuenta.
  enCamino?: Map<string, number>
}): FaltantePorOrden {
  const { ordenId, folio, clienteNombre, estado, createdAt, items, productos, preciosPorProducto, stockDisponible, enCamino } =
    args

  let solicitadoTotal = 0
  let surtibleTotal = 0
  let enCaminoTotal = 0
  const faltantes: FaltantePorOrdenItem[] = []
  const demanda: { productoId: string; pendiente: number; enStock: number }[] = []
  const consumo = new Map<string, number>()
  const enCaminoMapa = enCamino ?? new Map<string, number>()

  for (const item of items) {
    const producto = productos.get(item.productoId)
    if (!producto) continue
    const solicitada = aNumero(item.cantidadSolicitada)
    const surtida = aNumero(item.cantidadSurtida)
    const pendiente = Math.max(0, solicitada - surtida)
    const enStock = aNumero(producto.stockActual)
    // En el reparto, lo que se puede surtir se limita a lo que queda
    // en el turno de esta requisición; sin reparto es el stock completo.
    const disponible = stockDisponible
      ? Math.max(0, stockDisponible.get(item.productoId) ?? 0)
      : enStock
    const aSurtir = Math.min(disponible, pendiente)

    solicitadoTotal += solicitada
    surtibleTotal += surtida + aSurtir
    if (pendiente > 0) demanda.push({ productoId: item.productoId, pendiente, enStock })
    if (aSurtir > 0) sumarEnCamino(consumo, item.productoId, aSurtir)

    const construido = construirFaltanteItem({
      producto,
      solicitada,
      surtida,
      pendiente,
      aSurtir,
      disponible,
      enCamino: enCaminoMapa.get(item.productoId),
      preciosPorProducto,
    })
    enCaminoTotal += construido.enCaminoAplicado
    if (!construido.item) continue
    faltantes.push(construido.item)
  }

  const costos = resumenCostos(faltantes)

  return {
    ordenId,
    folio,
    clienteNombre,
    estado,
    createdAt,
    porcentajeSurtible: porcentajeSurtibleDe(solicitadoTotal, surtibleTotal),
    faltantes,
    costoEstimadoTotal: costos.costoEstimadoTotal,
    tieneSinPrecio: costos.tieneSinPrecio,
    enCaminoTotal,
    enCaminoPorProducto: [...enCaminoMapa.entries()].map(
      ([productoId, cantidad]) => ({ productoId, cantidad }),
    ),
    demanda,
    consumoStock: [...consumo.entries()].map(([productoId, cantidad]) => ({
      productoId,
      cantidad,
    })),
  }
}

// Reparto de stock por antigüedad (Alex, 2026-11-23): calcula el
// faltante de varias requisiciones en el orden dado — el llamador las
// pasa ya ordenadas de la más antigua a la más reciente — y cada una
// consume del stock lo que le toca; lo que sobra pasa a la siguiente.
//
// Antes, cada requisición restaba el stock completo por su cuenta y
// un producto pedido en varias quedaba con faltante 0 en todas las
// tarjetas aunque juntas sí les faltara (Escoba de espigas: pedían 86,
// había 70, faltaban 16 consolidadas y ninguna tarjeta lo mostraba).
// Con el reparto, la suma de los faltantes por tarjeta cuadra con el
// faltante consolidado de la vista General.
//
// El reparto solo decide cuánto hay que COMPRAR por requisición; no
// aparta ni reserva stock: al surtir, cada requisición toma del stock
// real que haya en ese momento, así que si se surte en otro orden los
// números se mueven, pero el total a comprar sigue siendo el mismo.
export function calcularFaltantesConStockRepartido(args: {
  ordenes: {
    ordenId: string
    folio: string
    clienteNombre: string
    estado: string
    createdAt: string
    items: ItemDemanda[]
  }[]
  productos: Map<string, ProductoStock>
  preciosPorProducto: Map<string, PrecioProveedor[]>
  // Lo en camino por requisición (ver calcularEnCamino): cada tarjeta
  // descuenta solo lo vinculado a ella.
  enCaminoPorOrden?: Map<string, Map<string, number>>
}): FaltantePorOrden[] {
  const stockRestante = new Map<string, number>(
    [...args.productos.entries()].map(([id, p]) => [
      id,
      Number(p.stockActual) || 0,
    ]),
  )
  const enCaminoPorOrden = args.enCaminoPorOrden ?? new Map<string, Map<string, number>>()
  return args.ordenes.map((orden) => {
    const resultado = calcularFaltantePorOrden({
      ordenId: orden.ordenId,
      folio: orden.folio,
      clienteNombre: orden.clienteNombre,
      estado: orden.estado,
      createdAt: orden.createdAt,
      items: orden.items,
      productos: args.productos,
      preciosPorProducto: args.preciosPorProducto,
      stockDisponible: stockRestante,
      enCamino: enCaminoPorOrden.get(orden.ordenId),
    })
    for (const toma of resultado.consumoStock) {
      const restante = stockRestante.get(toma.productoId) ?? 0
      stockRestante.set(
        toma.productoId,
        Math.max(0, restante - toma.cantidad),
      )
    }
    return resultado
  })
}

// Compra por requisición (Fase 1b): agrupa el faltante de UNA
// requisición por proveedor sugerido, para generar una orden de
// compra por proveedor con `generarOrdenCompra`. Solo entran los
// artículos con precio registrado; los "sin precio" se devuelven
// aparte para avisar que hay que pedirlos por WhatsApp y NO se compran.
export type ItemCompraPorProveedor = {
  productoId: string
  nombre: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

export type GrupoCompraProveedor = {
  proveedorId: string
  proveedorNombre: string
  items: ItemCompraPorProveedor[]
  subtotal: number
}

export type ArticuloSinPrecio = {
  productoId: string
  nombre: string
  cantidad: number
}

// Agrupa los faltantes por proveedor sugerido para generar una orden de compra por proveedor; los artículos sin proveedor o sin precio quedan en la lista sinPrecio.
export function agruparCompraPorProveedor(faltantes: FaltantePorOrdenItem[]): {
  grupos: GrupoCompraProveedor[]
  sinPrecio: ArticuloSinPrecio[]
} {
  const grupos: GrupoCompraProveedor[] = []
  const porProveedor = new Map<string, GrupoCompraProveedor>()
  const sinPrecio: ArticuloSinPrecio[] = []

  for (const item of faltantes) {
    if (!item.proveedorSugerido || item.costoEstimado === null) {
      sinPrecio.push({
        productoId: item.productoId,
        nombre: item.nombre,
        cantidad: item.faltante,
      })
      continue
    }
    const sugerido = item.proveedorSugerido
    let grupo = porProveedor.get(sugerido.proveedorId)
    if (!grupo) {
      grupo = {
        proveedorId: sugerido.proveedorId,
        proveedorNombre: sugerido.proveedorNombre,
        items: [],
        subtotal: 0,
      }
      porProveedor.set(sugerido.proveedorId, grupo)
      grupos.push(grupo)
    }
    const subtotal = item.faltante * sugerido.precioUnitario
    grupo.items.push({
      productoId: item.productoId,
      nombre: item.nombre,
      cantidad: item.faltante,
      precioUnitario: sugerido.precioUnitario,
      subtotal,
    })
    grupo.subtotal += subtotal
  }

  return { grupos, sinPrecio }
}

// Compra parcial por checkboxes (Alex, 2026-11-20): del diálogo
// "Comprar faltante de esta requisición" solo se compran los
// artículos marcados. Recibe los grupos ya armados y el conjunto de
// productoIds marcados; devuelve los grupos con solo esos artículos
// (subtotales recalculados) y sin los grupos que quedan vacíos. Lo
// no marcado queda como faltante para la próxima vez.
export function filtrarCompraSeleccionada(
  grupos: GrupoCompraProveedor[],
  marcados: ReadonlySet<string>,
): GrupoCompraProveedor[] {
  const visibles: GrupoCompraProveedor[] = []
  for (const grupo of grupos) {
    const items = grupo.items.filter((item) => marcados.has(item.productoId))
    if (items.length === 0) continue
    visibles.push({
      ...grupo,
      items,
      subtotal: items.reduce((acc, item) => acc + item.subtotal, 0),
    })
  }
  return visibles
}

// Anti-duplicado (Fase 1c ampliada): dos compras son "la misma" cuando
// tienen los mismos productos con las mismas cantidades, sin importar
// el orden. Se usa en el servidor antes de generar una orden de compra
// por requisición: si ya existe una PENDIENTE igual para esa
// requisición y ese proveedor, no se genera otra en silencio.
export function esMismaCompra(
  a: { productoId: string; cantidad: number }[],
  b: { productoId: string; cantidad: number }[],
): boolean {
  if (a.length === 0 || a.length !== b.length) return false
  const clave = (items: { productoId: string; cantidad: number }[]) =>
    items
      .map((item) => `${item.productoId}:${Number(item.cantidad) || 0}`)
      .sort()
      .join('|')
  return clave(a) === clave(b)
}

// Comprar+recibir (revisión mobile first): construye los ítems para
// `recibirMercancia` a partir de una orden de compra recién generada
// y de los artículos que se pidieron en ella. La recepción es por lo
// solicitado: cantidad_recibida = cantidad pedida. Solo entran los
// artículos que existen en la orden generada y con cantidad > 0; si
// la orden no trae sus ítems (p. ej. la columna aún no existe en
// producción), no se recibe nada y el llamador debe avisar.
export type ItemOrdenCompraGenerada = {
  id: string
  producto_id: string
  cantidad_solicitada: number
}

export type ItemRecepcionCompra = {
  id: string
  producto_id: string
  cantidad_recibida: number
}

// Cruza las cantidades recibidas con los renglones de la orden de compra (por producto) y arma los renglones de recepción; salta productos sin renglón o con cantidad cero o negativa.
export function construirItemsRecepcion(
  itemsGenerados: ItemOrdenCompraGenerada[],
  itemsPedidos: { productoId: string; cantidad: number }[],
): ItemRecepcionCompra[] {
  const porProducto = new Map(
    itemsGenerados.map((item) => [item.producto_id, item]),
  )
  const resultado: ItemRecepcionCompra[] = []
  for (const pedido of itemsPedidos) {
    const generado = porProducto.get(pedido.productoId)
    const cantidad = Number(pedido.cantidad) || 0
    if (!generado || cantidad <= 0) continue
    resultado.push({
      id: generado.id,
      producto_id: generado.producto_id,
      cantidad_recibida: cantidad,
    })
  }
  return resultado
}

// Agrupado de órdenes de compra por requisición (Fase 1c ampliada):
// un grupo por requisición vinculada, en orden de primera aparición,
// y al final el grupo "Sin requisición" (null) para las compras viejas
// o generadas desde la vista General.
export type RequisicionVinculada = {
  id: string
  folio: string
  clienteNombre: string
}

export type GrupoComprasPorRequisicion<T> = {
  requisicion: RequisicionVinculada | null
  ordenes: T[]
}

/**
 * ¿Se puede eliminar una orden de compra desde la app?
 *
 * Solo el admin y solo si la orden está PENDIENTE. Una orden
 * RECIBIDA no se puede borrar: el stock ya subió al recibirla y
 * borrar la orden no lo bajaría, así que quedaría el inventario
 * inflado sin rastro de la compra. La comprobación del servidor
 * (`eliminarOrdenCompra`) vuelve a verificar estado y admin; esto
 * solo decide si se muestra la opción en la UI.
 */
export function puedeEliminarOrdenCompra(
  estado: string,
  esAdmin: boolean,
): boolean {
  return esAdmin && estado === 'PENDIENTE'
}

// Agrupa las órdenes de compra por la requisición vinculada; las que no tienen requisición quedan en un grupo con requisicion null.
export function agruparComprasPorRequisicion<
  T extends { requisicion?: RequisicionVinculada | null },
>(ordenes: T[]): GrupoComprasPorRequisicion<T>[] {
  const grupos: GrupoComprasPorRequisicion<T>[] = []
  const porId = new Map<string, GrupoComprasPorRequisicion<T>>()
  let sinRequisicion: GrupoComprasPorRequisicion<T> | null = null

  for (const orden of ordenes) {
    const req = orden.requisicion ?? null
    if (!req) {
      if (!sinRequisicion) {
        sinRequisicion = { requisicion: null, ordenes: [] }
      }
      sinRequisicion.ordenes.push(orden)
      continue
    }
    let grupo = porId.get(req.id)
    if (!grupo) {
      grupo = { requisicion: req, ordenes: [] }
      porId.set(req.id, grupo)
      grupos.push(grupo)
    }
    grupo.ordenes.push(orden)
  }

  if (sinRequisicion) grupos.push(sinRequisicion)
  return grupos
}

// Resumen para la carpeta de un grupo de compras en Compras (estilo
// carpetas de Android): las compras visibles como miniaturas dentro
// de la carpeta, el resto como "+N" y el total estimado del grupo.
// La carpeta muestra 4 miniaturas como mucho; si hay más de 4, la
// última es el "+N" con las que no caben.
export function resumenCarpetaCompras<
  T extends { total_estimado: number | string },
>(ordenes: T[]): { totalEstimado: number; visibles: T[]; restantes: number } {
  const totalEstimado = ordenes.reduce(
    (suma, orden) => suma + (Number(orden.total_estimado) || 0),
    0,
  )
  const visibles =
    ordenes.length > 4 ? ordenes.slice(0, 3) : ordenes.slice(0, 4)
  return {
    totalEstimado,
    visibles,
    restantes: ordenes.length - visibles.length,
  }
}

// Demanda pendiente por producto, sumando todas las órdenes: lo que
// falta por surtir de cada artículo, sin descontar stock todavía.
function acumularDemanda(ordenes: { items: ItemDemanda[] }[]): Map<string, number> {
  const demandaPorProducto = new Map<string, number>()
  for (const orden of ordenes) {
    for (const item of orden.items) {
      const pendiente = Math.max(
        0,
        aNumero(item.cantidadSolicitada) - aNumero(item.cantidadSurtida),
      )
      if (pendiente <= 0) continue
      sumarEnCamino(demandaPorProducto, item.productoId, pendiente)
    }
  }
  return demandaPorProducto
}

// Consolida el faltante de las órdenes seleccionadas, descontando el
// stock una sola vez por producto. Si no hay selección, el llamador
// debe usar el consolidado general ya calculado en el servidor.
// `enCamino` (opcional) es lo que ya viene en camino en total
// (órdenes PENDIENTE): también se descuenta una sola vez.
export function consolidarFaltantesSeleccionados(args: {
  ordenes: { items: ItemDemanda[] }[]
  productos: Map<string, ProductoStock>
  enCamino?: Map<string, number>
}): { productoId: string; faltante: number }[] {
  const demandaPorProducto = acumularDemanda(args.ordenes)

  const enCaminoMapa = args.enCamino ?? new Map<string, number>()
  return [...demandaPorProducto.entries()]
    .map(([productoId, demanda]) => {
      const stock = aNumero(args.productos.get(productoId)?.stockActual)
      const camino = aNumero(enCaminoMapa.get(productoId))
      return { productoId, faltante: Math.max(0, demanda - stock - camino) }
    })
    .filter((f) => f.faltante > 0)
}
