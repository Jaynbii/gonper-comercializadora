// Relaciones de Supabase (Fase 2, 2026-12-04, Regla 8): sin tipos
// generados, una relación uno-a-uno llega como objeto, como arreglo
// de un elemento o como null. El tipo `Relacion<T>` estaba
// duplicado en Compras y Proveedores, y el unwrap
// `Array.isArray(x) ? x[0] ?? null : x` estaba copiado en Compras
// (3 sitios), Proveedores y `nombreCliente`. El tipo y el unwrap
// viven aquí una sola vez.
export type Relacion<T> = T | T[] | null

// Primer elemento de la relación, o null si viene vacía o null.
// Nunca devuelve `undefined`: los clientes hacen `?.nombre ?? ...`.
export function primeroRelacion<T>(relacion: Relacion<T>): T | null {
  const registro = Array.isArray(relacion) ? relacion[0] : relacion
  return registro ?? null
}
