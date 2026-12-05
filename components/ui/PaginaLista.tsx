import type { ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import TransicionPagina from '@/components/ui/TransicionPagina'
import ErrorCarga from '@/components/ui/ErrorCarga'

// Esqueleto de página de lista (Fase 2, 2026-12-04): Clientes e
// Inventario repetían el mismo esqueleto (0.85 en el dryer): crear
// cliente, consultar, error → ErrorCarga, éxito → cliente dentro
// de TransicionPagina. Cada página solo aporta su consulta
// (`cargar`, que devuelve los datos listos o el mensaje de error)
// y su render; el esqueleto vive aquí. El error de una segunda
// consulta (como las categorías de Inventario) lo decide la
// página: si no lo devuelve, se ignora, como antes.
export default async function PaginaLista<T>({
  mensajeError,
  cargar,
  render,
}: {
  mensajeError: string
  cargar: (
    supabase: SupabaseClient,
  ) => Promise<{ datos: T | null; error: string | null }>
  render: (datos: T | null) => ReactNode
}) {
  const supabase = await createClient()
  const { datos, error } = await cargar(supabase)
  if (error) return <ErrorCarga mensaje={mensajeError} />
  return <TransicionPagina>{render(datos)}</TransicionPagina>
}
