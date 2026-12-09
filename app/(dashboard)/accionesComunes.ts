'use server'

import { createClient } from '@/utils/supabase/server'
import {
  armarProyeccionFresca,
  type FilaProyeccion,
  type OrdenActivaParaProyeccion,
  type ProductoParaProyeccion,
} from '@/utils/proyeccionDemanda'

// Proyección de demanda recién calculada (Alex, 2026-12-09): el
// modal de Faltantes y el PDF no pueden usar los props con los que
// cargó el dashboard — si una requisición se editó después, salen
// con números viejos. Esta acción vuelve a leer requisiciones y
// stock en el momento y aplica LA MISMA fórmula que la página
// (calcularProyeccionDemanda), para que no haya dos cómputos.
export async function obtenerProyeccionFresca(): Promise<{
  proyeccion: FilaProyeccion[]
  ordenesActivas: number
}> {
  const supabase = await createClient()
  const [{ data: productos }, { data: ordenesActivas }] = await Promise.all([
    supabase
      .from('productos')
      .select('id, nombre, sku, stock_actual, unidad_medida'),
    supabase
      .from('ordenes')
      .select(
        `
        id, estado,
        orden_items ( cantidad_solicitada, cantidad_surtida, producto_id )
      `,
      )
      .in('estado', ['PENDIENTE', 'PARCIAL']),
  ])

  return armarProyeccionFresca(
    productos as ProductoParaProyeccion[] | null,
    ordenesActivas as OrdenActivaParaProyeccion[] | null,
  )
}
