// Nombre del cliente a partir del join de Supabase (objeto, arreglo
// o null). Función pura, sin 'use client': la usan la página de
// Requisiciones (servidor), el detalle [id] (servidor) y la lista
// (cliente). NO definirla dentro de un componente de cliente: la
// página del servidor la llamaba desde ListaRequisiciones.tsx y eso
// tronaba la lista con digest 3304562688 (Alex, 2026-12-03).
export const nombreCliente = (
  clientes: { nombre: string } | { nombre: string }[] | null,
): string => {
  if (!clientes) return 'Cliente desconocido'
  return Array.isArray(clientes)
    ? clientes[0]?.nombre || 'Cliente desconocido'
    : clientes.nombre
}
