'use client'

// Catálogo de productos (Fase 3, 2026-12-04): lista, alta, edición
// y borrado. El precio NO vive aquí: lo manda el proveedor (ver
// Proveedores) y en Inventario solo se duplicaba.
import { useState } from 'react'
import { Package, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import Modal from '@/components/ui/Modal'
import { crearProducto, actualizarProducto, eliminarProducto } from './actions'
import { UNIDADES_COMUNES } from '@/utils/unidades'
import { filtrarInventario, clasificarStock, type FiltroStock } from '@/utils/inventario'

type Producto = {
  id: string
  sku: string
  nombre: string
  unidad_medida: string | null
  // Sin precio_unitario a propósito: el precio lo manda el proveedor
  // (producto_proveedores) y en Inventario solo se duplicaba.
  // La columna sigue en la base de datos; aquí ya no se muestra
  // ni se edita.
  // number o string porque Supabase devuelve numeric como cadena;
  // al mostrar se convierte con Number().
  stock_actual: number | string
  stock_minimo: number | string
  categoria_id: string | null
  categorias?: { nombre?: string } | { nombre?: string }[] | null
}

// Máximo 2 decimales: el stock puede ser fraccionario (kilos,
 // litros) pero nunca necesita más precisión.
const numero = new Intl.NumberFormat('es-MX', {
  maximumFractionDigits: 2,
})

const FILTROS_STOCK: { id: FiltroStock; etiqueta: string }[] = [
  { id: 'todos', etiqueta: 'Todos' },
  { id: 'bajo', etiqueta: 'Bajo stock' },
  { id: 'sin', etiqueta: 'Sin stock' },
  { id: 'disponible', etiqueta: 'Disponible' },
]

// La categoría puede venir como objeto o como arreglo: sin tipos
// generados, Supabase devuelve el join uno-a-uno como arreglo y
// se toma el primero (mismo patrón que normalizarProveedores).
function nombreCategoria(producto: Producto) {
  const categoria = Array.isArray(producto.categorias)
    ? producto.categorias[0]
    : producto.categorias

  return categoria?.nombre || 'Sin categoría'
}

// La etiqueta se pinta desde clasificarStock (utils/inventario):
// esto es solo el adaptador a { etiqueta, badge } — los umbrales
// viven en un solo sitio (Fase 4; antes estaban duplicados aquí y
// en el util, y si cambiaba uno, el otro se quedaba viejo).
function estadoStock(actual: number, minimo: number) {
  const clase = clasificarStock(actual, minimo)

  if (clase === 'sin') {
    return {
      etiqueta: 'Agotado',
      badge: 'border-gonper-danger-border bg-gonper-danger-bg text-gonper-danger',
    }
  }

  if (clase === 'bajo') {
    return {
      etiqueta: 'Bajo mínimo',
      badge:
        'border-gonper-warning-border bg-gonper-warning-bg text-gonper-warning',
    }
  }

  return {
    etiqueta: 'Disponible',
    badge:
      'border-gonper-success-border bg-gonper-success-bg text-gonper-success',
  }
}

export default function InventoryClient({
  productosIniciales,
  categorias,
}: {
  productosIniciales: Producto[]
  categorias: { id: string; nombre: string }[]
}) {
  const [busqueda, setBusqueda] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState<string>('todas')
  const [filtroStock, setFiltroStock] = useState<FiltroStock>('todos')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [productoAEditar, setProductoAEditar] = useState<Producto | null>(null)
  const [productoAEliminar, setProductoAEliminar] = useState<Producto | null>(
    null,
  )
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [errorEliminar, setErrorEliminar] = useState('')

  // Con filtros activos el encabezado dice 'X de Y': que se vea
  // cuántos productos esconde el filtro.
  const hayFiltrosActivos =
    busqueda.trim() !== '' || categoriaFiltro !== 'todas' || filtroStock !== 'todos'

  // Toda la lógica de filtrado vive en utils/inventario (probable
  // sin renderizar): aquí solo se llama con los tres filtros.
  // Y esta pantalla NO copia la lista en estado local: renderiza
  // directo de los props, así que tras guardar el revalidatePath
  // del servidor ya actualiza la vista sin parche manual (distinto
  // de Proveedores, que sí copia la lista en useState).
  const productosFiltrados = filtrarInventario(productosIniciales, {
    termino: busqueda,
    categoriaId: categoriaFiltro,
    filtroStock,
  })

  // El modal se reutiliza para crear y editar: cada apertura parte
  // limpia (sin el error ni el envío de la vez anterior).
  const abrirCrear = () => {
    setProductoAEditar(null)
    setErrorMsg('')
    setIsSubmitting(false)
    setIsModalOpen(true)
  }

  const abrirEditar = (producto: Producto) => {
    setProductoAEditar(producto)
    setErrorMsg('')
    setIsSubmitting(false)
    setIsModalOpen(true)
  }

  // No se cierra mientras guarda o elimina: la respuesta del
  // servidor llegaría sin modal que la muestre.
  const cerrarEdicion = () => {
    if (isSubmitting) return
    setIsModalOpen(false)
    setErrorMsg('')
  }

  const cerrarEliminar = () => {
    if (isDeleting) return
    setProductoAEliminar(null)
    setErrorEliminar('')
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitting(true)
    setErrorMsg('')

    const formData = new FormData(e.currentTarget)
    const result = productoAEditar
      ? await actualizarProducto(productoAEditar.id, formData)
      : await crearProducto(formData)

    if (result?.error) {
      setErrorMsg(result.error)
      setIsSubmitting(false)
      return
    }

    setIsModalOpen(false)
    setIsSubmitting(false)
  }

  const handleEliminar = async () => {
    if (!productoAEliminar) return

    setIsDeleting(true)
    setErrorEliminar('')

    // El borrado lo valida el servidor: si el producto está en una
    // o más requisiciones, la acción devuelve el error y la lista
    // no cambia.
    const result = await eliminarProducto(productoAEliminar.id)

    if (result?.error) {
      setErrorEliminar(result.error)
      setIsDeleting(false)
      return
    }

    setProductoAEliminar(null)
    setIsDeleting(false)
  }

  // 295 × 4px = 1180px (Tailwind v4, forma corta): el mismo ancho
  // que el resto del dashboard (max-w-[1180px]).
  return (
    <div className="mx-auto max-w-295 pb-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11.5px] font-medium text-gonper-muted">
            {hayFiltrosActivos ? (
              <>
                {productosFiltrados.length} de {productosIniciales.length}{' '}
                {productosIniciales.length === 1 ? 'producto' : 'productos'}
              </>
            ) : (
              <>
                {productosIniciales.length}{' '}
                {productosIniciales.length === 1 ? 'producto' : 'productos'}{' '}
                en catálogo
              </>
            )}
          </p>
          <h1 className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.03em] sm:text-[30px]">
            Inventario
          </h1>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="btn btn-primary w-11 px-0 sm:w-auto sm:px-3.5"
          aria-label="Nuevo producto"
        >
          <Plus className="h-4 w-4" strokeWidth={2} />
          <span className="hidden sm:inline">Nuevo producto</span>
        </button>
      </header>

      {/* Barra de búsqueda y filtros fija, igual que Requisiciones y
          Compras (Alex, 2026-11-30): queda pegada arriba al bajar, para
          buscar o cambiar de filtro sin volver hasta arriba. */}
      <div className="sticky top-[-1.5rem] z-20 -mx-5 bg-gonper-bg px-5 pb-3 pt-4 md:-mx-8 md:top-[-2rem] md:px-8">
        <div className="relative max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gonper-muted"
            strokeWidth={1.75}
          />
          <input
            type="search"
            placeholder="Buscar por nombre o SKU"
            className="field pl-9"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-label="Buscar producto"
          />
        </div>

        {/* Filtros por stock y por categoría (se combinan con la
            búsqueda). Las filas hacen scroll horizontal sin barra
            visible: las categorías no caben en el teléfono y no
            deben empujar la lista hacia abajo. */}
        <div className="mt-3 space-y-2">
        <div
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Filtrar por stock"
        >
          {FILTROS_STOCK.map((filtro) => {
            const activo = filtroStock === filtro.id
            return (
              <button
                key={filtro.id}
                type="button"
                onClick={() => setFiltroStock(filtro.id)}
                aria-pressed={activo}
                className={`flex min-h-11 shrink-0 items-center justify-center rounded-full border px-3.5 text-[12.5px] font-medium transition-colors duration-[120ms] ${
                  activo
                    ? 'border-gonper-primary bg-gonper-primary text-gonper-on-primary'
                    : 'border-gonper-border bg-gonper-surface text-gonper-muted hover:text-gonper-text'
                }`}
              >
                {filtro.etiqueta}
              </button>
            )
          })}
        </div>

        <div
          className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Filtrar por categoría"
        >
          <button
            type="button"
            onClick={() => setCategoriaFiltro('todas')}
            aria-pressed={categoriaFiltro === 'todas'}
            className={`flex min-h-11 shrink-0 items-center justify-center rounded-full border px-3.5 text-[12.5px] font-medium transition-colors duration-[120ms] ${
              categoriaFiltro === 'todas'
                ? 'border-gonper-primary bg-gonper-primary text-gonper-on-primary'
                : 'border-gonper-border bg-gonper-surface text-gonper-muted hover:text-gonper-text'
            }`}
          >
            Todas
          </button>
          {categorias.map((categoria) => {
            const activo = categoriaFiltro === categoria.id
            return (
              <button
                key={categoria.id}
                type="button"
                onClick={() => setCategoriaFiltro(categoria.id)}
                aria-pressed={activo}
                className={`flex min-h-11 shrink-0 items-center justify-center rounded-full border px-3.5 text-[12.5px] font-medium transition-colors duration-[120ms] ${
                  activo
                    ? 'border-gonper-primary bg-gonper-primary text-gonper-on-primary'
                    : 'border-gonper-border bg-gonper-surface text-gonper-muted hover:text-gonper-text'
                }`}
              >
                {categoria.nombre}
              </button>
            )
          })}
        </div>
      </div>
      </div>

      {/* Vista móvil: tarjetas en el teléfono (la app se usa en
          móvil) y tabla en escritorio; mismo contenido y mismo
          orden. */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:hidden">
        {productosFiltrados.map((producto) => {
          const actual = Number(producto.stock_actual)
          const minimo = Number(producto.stock_minimo)
          const estado = estadoStock(actual, minimo)

          return (
            <article key={producto.id} className="card min-w-0 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="line-clamp-2 text-[14.5px] font-semibold leading-snug tracking-[-0.01em] text-gonper-text">
                    {producto.nombre}
                  </h2>
                  <p className="mt-1 font-mono text-[11.5px] text-gonper-muted">
                    {producto.sku}
                  </p>
                  <p className="mt-1 text-[11.5px] font-medium text-gonper-primary">
                    {nombreCategoria(producto)}
                  </p>
                </div>

                <div className="-mr-1 -mt-1 flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => abrirEditar(producto)}
                    className="btn-icon"
                    aria-label={`Editar ${producto.nombre}`}
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorEliminar('')
                      setProductoAEliminar(producto)
                    }}
                    className="btn-icon hover:bg-gonper-danger-bg hover:text-gonper-danger"
                    aria-label={`Eliminar ${producto.nombre}`}
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                  </button>
                </div>
              </div>

              <div className="mt-3 flex items-end justify-between gap-4 border-t border-gonper-border pt-3">
                <div>
                  <p className="text-[10.5px] font-medium uppercase tracking-widest text-gonper-muted">
                    Stock
                  </p>
                  <p className="mt-1 text-[18px] font-semibold leading-none tracking-[-0.02em] tabular-nums text-gonper-text">
                    {numero.format(actual)}
                    {producto.unidad_medida && (
                      <span className="ml-1.5 text-[11.5px] font-medium tracking-normal text-gonper-muted">
                        {producto.unidad_medida}
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className={`badge ${estado.badge}`}>
                  {estado.etiqueta}
                </span>
                <span className="text-[11px] text-gonper-muted">
                  Mínimo {numero.format(minimo)}
                </span>
              </div>
            </article>
          )
        })}

        {productosFiltrados.length === 0 && (
          <div className="card px-6 py-12 text-center">
            <Package className="mx-auto h-6 w-6 text-gonper-muted" strokeWidth={1.5} />
            <p className="mt-3 text-[14px] font-medium">Sin resultados</p>
            <p className="mt-1 text-[12.5px] text-gonper-muted">
              {hayFiltrosActivos
                ? 'No hay productos con este filtro.'
                : 'Agrega tu primer producto al catálogo.'}
            </p>
          </div>
        )}
      </div>

      {/* Vista escritorio */}
      <div className="mt-5 hidden overflow-hidden rounded-lg border border-gonper-border bg-gonper-surface md:block">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="border-b border-gonper-border bg-gonper-bg/60 text-[10.5px] font-medium uppercase tracking-widest text-gonper-muted">
              <th className="px-5 py-3 font-medium">SKU</th>
              <th className="px-5 py-3 font-medium">Producto</th>
              <th className="px-5 py-3 font-medium">Unidad</th>
              <th className="px-5 py-3 font-medium">Categoría</th>
              <th className="px-5 py-3 text-center font-medium">Stock</th>
              <th className="px-5 py-3 text-center font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gonper-border">
            {productosFiltrados.map((producto) => {
              const actual = Number(producto.stock_actual)
              const minimo = Number(producto.stock_minimo)
              const estado = estadoStock(actual, minimo)

              return (
                <tr
                  key={producto.id}
                  className="transition-colors duration-120 hover:bg-gonper-hover"
                >
                  <td className="px-5 py-3 font-mono text-[11.5px] text-gonper-muted">
                    {producto.sku}
                  </td>
                  <td className="px-5 py-3">
                    <p className="text-[13.5px] font-medium text-gonper-text">
                      {producto.nombre}
                    </p>
                  </td>
                  <td className="px-5 py-3 text-[12.5px] text-gonper-muted">
                    {producto.unidad_medida || '—'}
                  </td>
                  <td className="px-5 py-3 text-[12.5px] text-gonper-muted">
                    {nombreCategoria(producto)}
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[14px] font-semibold leading-none tabular-nums text-gonper-text">
                        {numero.format(actual)}
                      </span>
                      <span className={`badge ${estado.badge}`}>
                        {estado.etiqueta}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => abrirEditar(producto)}
                        className="btn-icon"
                        title="Editar"
                        aria-label={`Editar ${producto.nombre}`}
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorEliminar('')
                          setProductoAEliminar(producto)
                        }}
                        className="btn-icon hover:bg-gonper-danger-bg hover:text-gonper-danger"
                        title="Eliminar"
                        aria-label={`Eliminar ${producto.nombre}`}
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {productosFiltrados.length === 0 && (
          <div className="border-t border-gonper-border px-6 py-12 text-center">
            <p className="text-[14px] font-medium">Sin resultados</p>
            <p className="mt-1 text-[12.5px] text-gonper-muted">
              {hayFiltrosActivos
                ? 'No hay productos con este filtro.'
                : 'Agrega tu primer producto al catálogo.'}
            </p>
          </div>
        )}
      </div>

      {/* Crear / editar */}
      <Modal
        open={isModalOpen}
        onClose={cerrarEdicion}
        title={productoAEditar ? 'Editar producto' : 'Nuevo producto'}
        description={
          productoAEditar
            ? 'Actualiza los datos y las existencias.'
            : 'Registra un producto en el catálogo.'
        }
        footer={
          <>
            <button
              type="button"
              onClick={cerrarEdicion}
              disabled={isSubmitting}
              className="btn btn-quiet flex-1 sm:flex-none"
            >
              Cancelar
            </button>
            <button
              type="submit"
              form="producto-form"
              disabled={isSubmitting}
              className="btn btn-primary flex-1 sm:flex-none"
            >
              {isSubmitting
                ? 'Guardando…'
                : productoAEditar
                  ? 'Guardar cambios'
                  : 'Crear producto'}
            </button>
          </>
        }
      >
        {/* La key reinicia el formulario al abrir: defaultValue solo
            aplica al montar, y sin key el modal mostraría los datos
            del producto anterior. */}
        <form
          id="producto-form"
          key={`${productoAEditar?.id ?? 'nuevo'}-${isModalOpen ? 'abierto' : 'cerrado'}`}
          onSubmit={handleSubmit}
          className="px-5 py-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              {/* El SKU lo genera el servidor (ARTXXXX) y es
                  inmutable: es la identidad del producto en
                  requisiciones y compras, por eso aquí solo se
                  lee y nunca se escribe. */}
              <label className="field-label" htmlFor="sku">
                SKU (Automático)
              </label>
              <input
                id="sku"
                name="sku"
                readOnly
                defaultValue={productoAEditar ? productoAEditar.sku : 'Se generará automáticamente'}
                className="field cursor-not-allowed bg-gonper-bg text-gonper-muted"
              />
            </div>

            <div>
              {/* El stock se corrige a mano tras conteo físico: el
                  servidor registra el cambio como movimiento AJUSTE
                  para que el historial cuadre (doble inventario,
                  Alex 2026-12-01). El stock inicial que se escriba
                  al crear queda como ENTRADA. */}
              <label className="field-label" htmlFor="stock_actual">
                Stock actual
              </label>
              <input
                id="stock_actual"
                name="stock_actual"
                type="number"
                step="0.01"
                required
                defaultValue={productoAEditar?.stock_actual ?? '0'}
                className="field"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="field-label" htmlFor="nombre">
              Nombre del producto
            </label>
            <input
              id="nombre"
              name="nombre"
              required
              defaultValue={productoAEditar?.nombre || ''}
              className="field"
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="field-label" htmlFor="stock_minimo">
                Stock mínimo
              </label>
              <input
                id="stock_minimo"
                name="stock_minimo"
                type="number"
                step="0.01"
                required
                defaultValue={productoAEditar?.stock_minimo ?? '0'}
                className="field"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              {/* Sugerencias, no lista cerrada: la unidad debe
                  escribirse igual que en el proveedor; si cada
                  quien escribe distinto (KILO vs KILOGRAMO), el
                  cotejo no casa (verificado 2026-12-03). */}
              <label className="field-label" htmlFor="unidad_medida">
                Unidad de medida
              </label>
              <input
                id="unidad_medida"
                name="unidad_medida"
                list="unidades-comunes"
                defaultValue={productoAEditar?.unidad_medida || ''}
                className="field"
                placeholder="CAJA, LITRO, KILO"
              />
            </div>

            <div>
              <label className="field-label" htmlFor="categoria_id">
                Categoría
              </label>
              <select
                id="categoria_id"
                name="categoria_id"
                defaultValue={productoAEditar?.categoria_id || ''}
                className="field"
              >
                <option value="">Sin categoría</option>
                {categorias.map((categoria) => (
                  <option key={categoria.id} value={categoria.id}>
                    {categoria.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <datalist id="unidades-comunes">
            {UNIDADES_COMUNES.map((unidad) => (
              <option key={unidad} value={unidad} />
            ))}
          </datalist>

          {errorMsg && (
            <p className="mt-4 rounded-md border border-gonper-danger-border bg-gonper-danger-bg px-3 py-2 text-[12.5px] text-gonper-danger">
              {errorMsg}
            </p>
          )}

          <p className="mt-4 text-[12px] text-gonper-muted">
            El precio no se gestiona aquí: lo define el proveedor, en
            Proveedores.
          </p>
        </form>
      </Modal>

      {/* Confirmar eliminación */}
      <Modal
        open={!!productoAEliminar}
        onClose={cerrarEliminar}
        title="Eliminar producto"
        description="Esta acción no se puede deshacer."
        footer={
          <>
            <button
              type="button"
              onClick={cerrarEliminar}
              disabled={isDeleting}
              className="btn btn-quiet"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleEliminar}
              disabled={isDeleting}
              className="btn border border-gonper-danger bg-gonper-danger text-white hover:bg-gonper-danger/90"
            >
              {isDeleting ? 'Eliminando…' : 'Eliminar'}
            </button>
          </>
        }
      >
        <div className="px-5 py-5">
          <p className="text-[13.5px] leading-relaxed">
            ¿Eliminar{' '}
            <strong className="font-semibold">{productoAEliminar?.nombre}</strong>
            ? Se quitará del catálogo y dejará de aparecer en nuevas
            requisiciones.
          </p>
          {errorEliminar && (
            <p className="mt-3 rounded-md border border-gonper-danger-border bg-gonper-danger-bg px-3 py-2 text-[12.5px] text-gonper-danger">
              {errorEliminar}
            </p>
          )}
        </div>
      </Modal>
    </div>
  )
}