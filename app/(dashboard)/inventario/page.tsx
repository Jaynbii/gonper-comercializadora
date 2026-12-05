import PaginaLista from '@/components/ui/PaginaLista'
import InventoryClient from './InventoryClient'

export default function InventarioPage() {
  return (
    <PaginaLista
      mensajeError="Error al cargar el inventario"
      cargar={async (supabase) => {
        // 1. Traemos los productos con su categoría
        const { data: productos, error } = await supabase
          .from('productos')
          .select(`*, categorias (nombre)`)
          .order('nombre', { ascending: true })

        // 2. Traemos todas las categorías para el select (su error
        // se ignora, como antes: solo el de productos muestra error).
        const { data: categorias } = await supabase
          .from('categorias')
          .select('id, nombre')
          .order('nombre', { ascending: true })

        return { datos: { productos, categorias }, error: error?.message ?? null }
      }}
      render={(datos) => (
        <InventoryClient
          productosIniciales={datos?.productos || []}
          categorias={datos?.categorias || []}
        />
      )}
    />
  )
}
