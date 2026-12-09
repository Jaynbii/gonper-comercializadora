// Proyección de demanda del dashboard: UNA sola fórmula, usada por
// la página (server component) y por la acción que refresca el modal
// y el PDF con datos frescos (Alex, 2026-12-09: el PDF salía con
// números viejos porque el modal usaba los props congelados al cargar
// el dashboard). Requerido es lo que falta por surtir (solicitada −
// surtida), no el total pedido; el stock descuenta el faltante, que
// no baja de cero; solo entran requisiciones activas (la consulta ya
// filtra PENDIENTE/PARCIAL, aquí solo se agrega).

export type FilaProyeccion = {
  id: string
  nombre: string
  sku: string
  unidad: string | null
  requerido: number
  stock: number
  faltante: number
}

export type ProductoParaProyeccion = {
  id: string
  nombre: string
  sku: string
  stock_actual: number | string | null
  unidad_medida: string | null
}

export type ItemOrdenActiva = {
  cantidad_solicitada: number | string
  cantidad_surtida: number | string
  producto_id: string
}

export type OrdenActivaParaProyeccion = {
  id: string
  estado: string
  orden_items: ItemOrdenActiva[] | null
}

export function calcularProyeccionDemanda(
  productos: ProductoParaProyeccion[],
  ordenesActivas: OrdenActivaParaProyeccion[],
): FilaProyeccion[] {
  const demandaPorProducto: Record<string, number> = {}

  for (const orden of ordenesActivas) {
    for (const item of orden.orden_items ?? []) {
      const pendiente =
        Number(item.cantidad_solicitada) - Number(item.cantidad_surtida)

      if (pendiente > 0) {
        demandaPorProducto[item.producto_id] =
          (demandaPorProducto[item.producto_id] ?? 0) + pendiente
      }
    }
  }

  return productos
    .map((producto) => {
      const requerido = demandaPorProducto[producto.id] ?? 0
      const stock = Number(producto.stock_actual) || 0

      return {
        id: producto.id,
        nombre: producto.nombre,
        sku: producto.sku,
        unidad: producto.unidad_medida ?? null,
        requerido,
        stock,
        faltante: Math.max(0, requerido - stock),
      }
    })
    .filter((fila) => fila.requerido > 0)
    .sort((a, b) => b.faltante - a.faltante)
}

// Respuesta de la acción de proyección fresca: la misma fórmula más
// el conteo de requisiciones activas. Los nulos de Supabase (sin
// filas) se tratan como listas vacías aquí —en lo puro y testeable—
// para que la acción del servidor quede como un envoltorio fino sin
// ramas propias.
export function armarProyeccionFresca(
  productos: ProductoParaProyeccion[] | null,
  ordenesActivas: OrdenActivaParaProyeccion[] | null,
): { proyeccion: FilaProyeccion[]; ordenesActivas: number } {
  const listaProductos = productos ?? []
  const listaOrdenes = ordenesActivas ?? []
  return {
    proyeccion: calcularProyeccionDemanda(listaProductos, listaOrdenes),
    ordenesActivas: listaOrdenes.length,
  }
}
