// Filtros de Inventario (Gonper).
//
// Código puro, sin Supabase ni Next.js, para poder probarlo con
// `node --test` sin base de datos.
//
// El precio NO se filtra aquí: en Inventario el precio se quitó
// (decisión de Alex, nov 2026) porque el precio lo manda el
// proveedor y en Inventario solo se duplicaba. El precio vive en
// Proveedores (producto_proveedores) y en Compras.
//
// La búsqueda sin acentos ni mayúsculas usa el `normalizarTexto`
// compartido de utils/normalizarTexto (el mismo de Clientes,
// Proveedores y el cotejo): no se duplica aquí (Fase 1 de la
// limpieza, dic 2026; su módulo propio en la re-revisión).
import { normalizarTexto } from './normalizarTexto.ts'

export type FiltroStock = 'todos' | 'bajo' | 'sin' | 'disponible'

export type ProductoInventario = {
  nombre: string
  sku: string
  categoria_id: string | null
  stock_actual: number | string
  stock_minimo: number | string
}

/**
 * Clasificación de stock, MISMA lógica que `estadoStock()` en
 * InventoryClient.tsx (la que pinta la etiqueta Agotado /
 * Bajo mínimo / Disponible):
 * - Sin stock: stock_actual <= 0.
 * - Bajo stock: 0 < stock_actual <= stock_minimo (el stock en el
 *   mínimo ya es bajo, como muestra la etiqueta).
 * - Disponible: stock_actual > stock_minimo.
 */
export function clasificarStock(
  stockActual: number,
  stockMinimo: number,
): 'sin' | 'bajo' | 'disponible' {
  if (stockActual <= 0) return 'sin'
  if (stockActual <= stockMinimo) return 'bajo'
  return 'disponible'
}

// Cada predicado es una sola condición: filtrarInventario es la
// composición de los tres (Fase 4; antes era una sola función con
// CRAP 13.0).
export function coincideTermino(
  producto: ProductoInventario,
  termino: string,
): boolean {
  if (!termino) return true
  const nombre = normalizarTexto(producto.nombre)
  const sku = normalizarTexto(producto.sku)
  return nombre.includes(termino) || sku.includes(termino)
}

export function coincideCategoria(
  producto: ProductoInventario,
  categoriaId: string,
): boolean {
  return categoriaId === 'todas' || producto.categoria_id === categoriaId
}

export function coincideStock(
  producto: ProductoInventario,
  filtroStock: FiltroStock,
): boolean {
  if (filtroStock === 'todos') return true
  const actual = Number(producto.stock_actual) || 0
  const minimo = Number(producto.stock_minimo) || 0
  return clasificarStock(actual, minimo) === filtroStock
}

// Filtra el catálogo por término de búsqueda (sin acentos ni mayúsculas), categoría y estado de stock; no muta la lista original.
export function filtrarInventario<T extends ProductoInventario>(
  productos: T[],
  filtros: {
    termino?: string
    categoriaId?: string | null
    filtroStock?: FiltroStock
  },
): T[] {
  const termino = normalizarTexto((filtros.termino ?? '').trim())
  const categoriaId = filtros.categoriaId ?? 'todas'
  const filtroStock = filtros.filtroStock ?? 'todos'

  return productos.filter(
    (producto) =>
      coincideTermino(producto, termino) &&
      coincideCategoria(producto, categoriaId) &&
      coincideStock(producto, filtroStock),
  )
}
