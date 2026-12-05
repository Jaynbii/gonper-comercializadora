// Buscador de la lista de requisiciones (Alex, 2026-11-25): filtra
// por folio, cliente o estado, sin acentos y sin importar mayúsculas.
// Puro (sin Supabase ni React) para probarlo con `node --test`.

import { normalizarTexto } from './normalizarTexto.ts'

export type RequisicionBuscable = {
  id: string
  folio: string
  cliente: string
  estado: string
}

// Pestañas de la lista de requisiciones (Alex, 2026-11-26): mismo
// menú que Compras — Todas, Pendientes, Parciales y Entregadas.
// Borrador y Cancelada no tienen pestaña propia y solo se ven en
// Todas (hoy no hay ninguna de las dos en la lista).
export type TabRequisiciones = 'TODAS' | 'PENDIENTE' | 'PARCIAL' | 'ENTREGADA'

export function filtrarPorEstado(
  requisiciones: RequisicionBuscable[],
  tab: TabRequisiciones,
): RequisicionBuscable[] {
  if (tab === 'TODAS') return requisiciones
  return requisiciones.filter((r) => r.estado === tab)
}

export function filtrarRequisiciones(
  requisiciones: RequisicionBuscable[],
  busqueda: string,
): RequisicionBuscable[] {
  const texto = normalizarTexto(busqueda)
  if (!texto) return requisiciones
  return requisiciones.filter((r) =>
    [r.folio, r.cliente, r.estado].some((campo) =>
      normalizarTexto(campo).includes(texto),
    ),
  )
}
