// Criterio único de precio válido (Gonper).
//
// Un precio solo es válido si es mayor a 0: el mismo criterio que
// detectarHuecos (utils/huecosProveedor.ts) usa para decidir si un
// producto "tiene precio". Antes cada camino tenía su propio
// criterio — guardarPrecio aceptaba el 0, el formulario de agregar
// no validaba nada y el de huecos ya exigía > 0 — así que un precio
// editado a 0 reaparecía como hueco "sin precio" (Fase 3, hallazgo
// n.º 1; unificado en Fase 4). Lo usan los tres caminos del cliente
// (ProveedoresClient) y las dos acciones del servidor
// (proveedores/actions.ts).
export function esPrecioValido(precio: number): boolean {
  return Number.isFinite(precio) && precio > 0
}
