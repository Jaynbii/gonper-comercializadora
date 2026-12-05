// Nombre del cliente a partir del join de Supabase (objeto, arreglo
// o null). Función pura, sin 'use client': la usan la página de
// Requisiciones (servidor), el detalle [id] (servidor) y la lista
// (cliente). NO definirla dentro de un componente de cliente: la
// página del servidor la llamaba desde ListaRequisiciones.tsx y eso
// tronaba la lista con digest 3304562688 (Alex, 2026-12-03).
//
// Unificada en Fase 2 (2026-12-04): los `nombreCliente` locales de
// CompletasStat y DashboardView (idénticos entre sí, 1.00 en el
// dryer) usaban el fallback 'Cliente sin asignar'; aquí el fallback
// es parámetro opcional (por defecto 'Cliente desconocido') y la
// entrada es `unknown`, así que un valor no-objeto o sin `nombre`
// devuelve el fallback en vez de `undefined`.
export const nombreCliente = (
  clientes: unknown,
  fallback = 'Cliente desconocido',
): string => {
  const registro = Array.isArray(clientes) ? clientes[0] : clientes

  if (!registro || typeof registro !== 'object') return fallback

  const nombre = (registro as { nombre?: unknown }).nombre

  return typeof nombre === 'string' && nombre ? nombre : fallback
}
