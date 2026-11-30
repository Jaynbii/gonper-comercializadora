// Lectura automática del archivo (Alex, 2026-11-29): su jefe no
// entendía el paso manual "Leer archivo" — al subir la foto o el PDF,
// la lectura tiene que arrancar sola. Esta es la decisión, pura y
// probada sin montar React: solo arranca en la tarjeta grande de
// "siguiente paso" (recién subida o detalle sin artículos), con un
// archivo real, y solo si ese archivo aún no se leyó en la sesión.
// La variante compacta de la lista nunca arranca sola.
export function debeLeerAutomaticamente(args: {
  grande: boolean
  pdfPath: string
  yaLeidos: ReadonlySet<string>
}): boolean {
  if (!args.grande) return false
  if (!args.pdfPath.trim()) return false
  if (args.yaLeidos.has(args.pdfPath)) return false
  return true
}
