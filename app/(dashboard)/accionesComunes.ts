'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import {
  eliminarRegistro,
  type EliminarRegistroOpciones,
} from '@/utils/eliminarRegistro'

// Borrar + revalidar (Fase 2, 2026-12-04): `eliminarCliente`,
// `eliminarProducto`, `eliminarProveedor` y
// `quitarProductoAProveedor` compartían el mismo cuerpo (1.00 en
// el dryer): crear cliente, borrar con mensaje de dependencias y
// revalidar la ruta en éxito. El flujo vive aquí una sola vez; cada
// action es una línea con sus datos (tabla, mensaje, ruta) en una
// constante con nombre junto a la función.
export async function eliminarYRevalidar(
  opciones: EliminarRegistroOpciones & { ruta: string },
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient()
  const resultado = await eliminarRegistro(supabase, opciones)
  if (resultado.success) revalidatePath(opciones.ruta)
  return resultado
}
