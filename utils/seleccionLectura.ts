// Selección inicial del modal de revisión: todas las filas detectadas
// empiezan seleccionadas, también las nuevas que aún no están en el
// inventario. Antes solo se seleccionaban las que ya existían en BD y
// Confirmar solo guarda las seleccionadas, así que un artículo nuevo
// se perdía en silencio si el usuario confirmaba con prisa. El
// bloqueo de confirmar (una seleccionada sin registrar no deja
// confirmar) convierte esa pérdida en un aviso visible: hay que
// registrarla o desmarcarla.
export function seleccionInicial(filas: { key: string }[]): Set<string> {
  return new Set(filas.map((fila) => fila.key))
}
