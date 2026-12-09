import { createClient } from '@/utils/supabase/server'
import {
  calcularProyeccionDemanda,
  type OrdenActivaParaProyeccion,
  type ProductoParaProyeccion,
} from '@/utils/proyeccionDemanda'
import DashboardView, {
  type FilaProyeccion,
  type OrdenCompleta,
  type UltimaOrden,
} from './DashboardView'
import TransicionPagina from '@/components/ui/TransicionPagina'

export default async function DashboardPage() {
  const supabase = await createClient()

  const [
    { count: ordenesPendientes },
    { count: ordenesParciales },
    { data: productos },
    { data: ultimasOrdenes },
    { data: ordenesActivas },
    { data: ordenesCompletas },
  ] = await Promise.all([
    supabase
      .from('ordenes')
      .select('*', { count: 'exact', head: true })
      .eq('estado', 'PENDIENTE'),
    supabase
      .from('ordenes')
      .select('*', { count: 'exact', head: true })
      .eq('estado', 'PARCIAL'),
    supabase
      .from('productos')
      .select('id, nombre, sku, stock_actual, stock_minimo, unidad_medida'),
    supabase
      .from('ordenes')
      .select('id, folio, estado, created_at, clientes (nombre)')
      .order('created_at', { ascending: false })
      .limit(5),
    supabase
      .from('ordenes')
      .select(
        `
        id, estado,
        orden_items ( cantidad_solicitada, cantidad_surtida, producto_id )
      `,
      )
      .in('estado', ['PENDIENTE', 'PARCIAL']),
    // Completas = entregadas Y con foto firmada y sellada (definición de
    // Alex, 2026-11-17). La más recientemente firmada primero.
    supabase
      .from('ordenes')
      .select(
        'id, folio, estado, created_at, factura_firmada_en, clientes (nombre)',
      )
      .eq('estado', 'ENTREGADA')
      .not('factura_firmada_path', 'is', null)
      .order('factura_firmada_en', { ascending: false }),
  ])

  // La proyección se calcula en el helper compartido
  // (utils/proyeccionDemanda.ts): la misma fórmula que usa la acción
  // que refresca el modal y el PDF, para que no haya dos cómputos.
  const proyeccion: FilaProyeccion[] = calcularProyeccionDemanda(
    (productos ?? []) as ProductoParaProyeccion[],
    (ordenesActivas ?? []) as OrdenActivaParaProyeccion[],
  )

  const stockCritico =
    productos?.filter(
      (producto) => Number(producto.stock_actual) <= Number(producto.stock_minimo),
    ).length ?? 0

  const hoyCrudo = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Mazatlan',
  }).format(new Date())
  const hoy = hoyCrudo.charAt(0).toUpperCase() + hoyCrudo.slice(1)

  return (
    <TransicionPagina>
    <DashboardView
      hoy={hoy}
      pendientes={ordenesPendientes ?? 0}
      parciales={ordenesParciales ?? 0}
      stockCritico={stockCritico}
      totalProductos={productos?.length ?? 0}
      ultimasOrdenes={(ultimasOrdenes ?? []) as UltimaOrden[]}
      proyeccion={proyeccion}
      completas={(ordenesCompletas ?? []) as OrdenCompleta[]}
    />
    </TransicionPagina>
  )
}
