import PaginaLista from '@/components/ui/PaginaLista'
import ClientesClient from './ClientesClient'

export default function ClientesPage() {
  return (
    <PaginaLista
      mensajeError="Error al cargar clientes"
      cargar={async (supabase) => {
        const { data, error } = await supabase
          .from('clientes')
          .select('*')
          .order('nombre', { ascending: true })
        return { datos: data, error: error?.message ?? null }
      }}
      render={(clientes) => <ClientesClient clientesIniciales={clientes || []} />}
    />
  )
}
