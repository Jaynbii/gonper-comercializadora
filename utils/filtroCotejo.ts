// Filtros por artículo del cotejo del detalle de la requisición
// (Alex, 2026-11-24): buscador por nombre o SKU + filtros por estado.
// Es código puro, sin Supabase ni React, para probarlo con
// `node --test` sin montar componentes: la vista solo dibuja lo que
// esto devuelve.

import type { EstadoCotejo } from './cotejoRequisicion.ts'
import { normalizarTexto } from './normalizarTexto.ts'

// Una fila del cotejo, ya con el estado calculado (ver
// `estadoCotejoItem` en cotejoRequisicion.ts). La página del detalle
// la arma en el servidor y se la pasa al componente cliente.
export type FilaCotejo = {
  id: string
  nombre: string
  sku: string
  unidad: string
  solicitado: number
  stock: number
  surtido: number
  aSurtir: number
  faltante: number
  estado: EstadoCotejo
}

export type FiltroCotejo =
  | 'todos'
  | 'sin-stock'
  | 'parcial'
  | 'completo'
  | 'surtidos'
  | 'sin-surtir'

export const FILTROS_COTEJO: { id: FiltroCotejo; etiqueta: string }[] = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'sin-stock', etiqueta: 'Sin stock' },
  { id: 'parcial', etiqueta: 'Parcial' },
  { id: 'completo', etiqueta: 'Completo' },
  { id: 'surtidos', etiqueta: 'Surtidos' },
  { id: 'sin-surtir', etiqueta: 'Sin surtir' },
]

// Cada predicado es una sola condición: filtrarCotejo es la
// composición de los dos (Fase 4; antes era una sola función con
// CRAP 10.0).
export function coincideTextoCotejo(fila: FilaCotejo, texto: string): boolean {
  if (texto === '') return true
  const nombre = normalizarTexto(fila.nombre)
  const sku = normalizarTexto(fila.sku)
  return nombre.includes(texto) || sku.includes(texto)
}

export function coincideEstadoCotejo(fila: FilaCotejo, filtro: FiltroCotejo): boolean {
  switch (filtro) {
    case 'todos':
      return true
    case 'sin-stock':
      return fila.estado === 'sin-stock'
    case 'parcial':
      return fila.estado === 'parcial'
    case 'completo':
      return fila.estado === 'completo'
    case 'surtidos':
      return fila.surtido > 0
    case 'sin-surtir':
      return fila.estado === 'sin-surtir'
  }
}

// Filtra las filas del cotejo por texto (nombre o SKU) y por estado.
// El filtro "Surtidos" muestra solo los artículos con algo entregado.
export function filtrarCotejo(
  filas: FilaCotejo[],
  busqueda: string,
  filtro: FiltroCotejo,
): FilaCotejo[] {
  const texto = normalizarTexto(busqueda)
  return filas.filter(
    (fila) =>
      coincideTextoCotejo(fila, texto) &&
      coincideEstadoCotejo(fila, filtro),
  )
}
