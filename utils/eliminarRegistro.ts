import type { SupabaseClient } from '@supabase/supabase-js'

// Borra un registro con mensaje amigable cuando tiene dependencias
// (Fase 2, 2026-12-04): `eliminarCliente`, `eliminarProducto`,
// `eliminarProveedor` y `quitarProductoAProveedor` compartían la
// misma forma (1.00 / 0.84 en el dryer). Este helper solo borra y
// mapea el error; NO revalida: cada action revalida su ruta en
// éxito, como hoy (así el helper es testeable sin `next/cache`).
//
// - `mensajeSiTieneDependencias`: texto cuando el borrado falla por
//   llave foránea (código 23503). Sin mensaje, todo error devuelve
//   `error.message` (caso `quitarProductoAProveedor`).
// - `cualquierErrorEsDependencia`: en Proveedores cualquier error de
//   borrado se reporta como historial (el único fallo realista es
//   FK); sin el flag, solo el 23503 usa el mensaje.
export type EliminarRegistroOpciones = {
  tabla: string
  id: string
  mensajeSiTieneDependencias?: string
  cualquierErrorEsDependencia?: boolean
}

export async function eliminarRegistro(
  supabase: SupabaseClient,
  opciones: EliminarRegistroOpciones,
): Promise<{ success: boolean; error?: string }> {
  const { error } = await supabase
    .from(opciones.tabla)
    .delete()
    .eq('id', opciones.id)

  if (error) {
    if (
      opciones.cualquierErrorEsDependencia ||
      error.code === '23503'
    ) {
      if (opciones.mensajeSiTieneDependencias) {
        return { success: false, error: opciones.mensajeSiTieneDependencias }
      }
    }
    return { success: false, error: error.message }
  }

  return { success: true }
}
