'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  Folder,
  Loader2,
  MoreHorizontal,
  Package,
  ReceiptText,
  ShoppingCart,
  Trash2,
  Truck,
  X,
  ArrowUpRight,
} from 'lucide-react'
import Modal from '@/components/ui/Modal'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import EmptyState from '@/components/ui/EmptyState'
import PageHeader from '@/components/ui/PageHeader'
import { Badge } from '@/components/EstadoBadge'
import { eliminarOrdenCompra, generarOrdenCompra, recibirMercancia } from './actions'
import {
  agruparCompraPorProveedor,
  agruparComprasPorRequisicion,
  consolidarFaltantesSeleccionados,
  construirItemsRecepcion,
  filtrarCompraSeleccionada,
  puedeEliminarOrdenCompra,
  restantePorRecibir,
  resumenCarpetaCompras,
  sumarEnCaminoDeOrdenes,
  type FaltantePorOrden,
  type GrupoCompraProveedor,
  type GrupoComprasPorRequisicion,
} from '@/utils/faltantesPorOrden'
import {
  armarFilasFaltantesPdf,
  generarPdfFaltantes,
  nombreArchivoPdf,
  normalizarNombreArchivoPdf,
} from '@/utils/faltantesPdf'
import { fijarAnchoBoton } from '@/utils/botonCarga'

type Proveedor = {
  id: string
  nombre: string
  producto_proveedores?: {
    producto_id: string
    precio_unitario: number | string
  }[]
}

type Faltante = {
  id: string
  nombre: string
  sku: string
  unidad_medida: string | null
  faltante: number
}

type ItemCompra = {
  id: string
  cantidad_solicitada: number | string
  cantidad_recibida: number | string
  productos?: {
    id: string
    nombre: string
    sku: string
    unidad_medida: string | null
  } | null
}

type Requisicion = {
  id: string
  folio: string
  estado: string
  created_at: string
  clientes?: { nombre: string } | null
}

type OrdenCompra = {
  id: string
  folio: string
  estado: string
  total_estimado: number | string
  created_at: string
  proveedores?: { nombre: string } | null
  orden_compra_items?: ItemCompra[]
  // Para qué requisición se generó (null = vieja o general).
  requisicion?: {
    id: string
    folio: string
    clienteNombre: string
  } | null
}

const moneda = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
})

const numero = new Intl.NumberFormat('es-MX', {
  maximumFractionDigits: 2,
})

const fecha = new Intl.DateTimeFormat('es-MX', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function PorOrdenCards({
  ordenes,
  seleccionadas,
  onToggle,
  onComprar,
  comprandoId,
}: {
  ordenes: FaltantePorOrden[]
  seleccionadas: string[]
  onToggle: (ordenId: string) => void
  onComprar: (orden: FaltantePorOrden) => void
  comprandoId: string | null
}) {
  if (ordenes.length === 0) {
    return (
      <div className="card mt-4">
        <EmptyState
          icon={<CheckCircle2 className="h-6 w-6" strokeWidth={1.5} />}
          title="Sin requisiciones activas"
          description="No hay requisiciones pendientes o parciales por surtir."
        />
      </div>
    )
  }

  return (
    <div className="mt-4 grid grid-cols-1 gap-3">
      {ordenes.map((orden) => {
        const seleccionada = seleccionadas.includes(orden.ordenId)
        return (
          <article
            key={orden.ordenId}
            id={`req-card-${orden.ordenId}`}
            className={`card scroll-mt-24 p-4 ${
              seleccionada ? 'ring-2 ring-gonper-primary' : ''
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">
                    {orden.clienteNombre}
                  </h2>
                  <Badge tono={orden.estado === 'PARCIAL' ? 'warning' : 'warning'}>
                    {orden.estado === 'PARCIAL' ? 'Parcial' : 'Pendiente'}
                  </Badge>
                  <span className="rounded bg-gonper-surface-muted px-1.5 py-0.5 text-[12px] font-semibold text-gonper-text">
                    {orden.folio}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-gonper-muted">
                  {fecha.format(new Date(orden.createdAt))} · Se puede surtir
                  el{' '}
                  <span className="font-semibold text-gonper-text">
                    {orden.porcentajeSurtible}%
                  </span>{' '}
                  con el stock actual
                </p>
              </div>

              {/* Mobile first: acciones apiladas a lo ancho en móvil; en
                  escritorio vuelven a ir en fila. Antes iban en una sola
                  fila y a 360px el botón "Ir a surtir" se salía de la card. */}
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:shrink-0 sm:flex-row sm:items-center">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={seleccionada}
                  aria-label={`Seleccionar requisición ${orden.folio} para comprar su faltante`}
                  onClick={() => onToggle(orden.ordenId)}
                  className="check-btn flex min-h-11 cursor-pointer items-center gap-2 text-[12.5px] font-medium"
                >
                  <span aria-hidden="true" className="check-box">
                    <svg viewBox="0 0 20 20">
                      <path d="M4 10.5 8.5 15 16 6.5" />
                    </svg>
                  </span>
                  Elegir para comprar
                </button>
                <Link
                  href={`/ordenes/${orden.ordenId}`}
                  transitionTypes={['nav-forward']}
                  className="btn btn-primary w-full justify-center sm:w-auto sm:shrink-0"
                >
                  Ir a surtir esta requisición
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                </Link>
              </div>
            </div>

            {orden.faltantes.length === 0 ? (
              orden.enCaminoTotal > 0 ? (
                <p className="mt-3 border-t border-gonper-border pt-3 text-[12.5px] text-gonper-warning">
                  Sin faltantes por comprar: hay{' '}
                  {numero.format(orden.enCaminoTotal)}{' '}
                  {orden.enCaminoTotal === 1 ? 'artículo' : 'artículos'} en
                  camino. Cuando lleguen, la requisición se podrá surtir.
                </p>
              ) : (
                <p className="mt-3 border-t border-gonper-border pt-3 text-[12.5px] text-gonper-success">
                  Sin faltantes: esta requisición se puede surtir completa con el
                  stock actual.
                </p>
              )
            ) : (
              <>
                <ul className="mt-3 space-y-2 border-t border-gonper-border pt-3">
                  {orden.faltantes.map((item) => (
                    <li
                      key={item.productoId}
                      className="flex flex-col gap-1 text-[12.5px] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="min-w-0 break-words">
                        <span className="font-medium">{item.nombre}</span>{' '}
                        <span className="text-gonper-muted">
                          · Faltan {numero.format(item.faltante)}{' '}
                          {item.unidadMedida || ''}
                          {item.enCamino > 0 && (
                            <> · En camino {numero.format(item.enCamino)}</>
                          )}
                        </span>
                      </span>
                      <span className="shrink-0 text-gonper-muted">
                        {item.proveedorSugerido
                          ? `${item.proveedorSugerido.proveedorNombre} · ${moneda.format(item.proveedorSugerido.precioUnitario)} c/u`
                          : 'sin precio, pedir por WhatsApp'}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 border-t border-gonper-border pt-2 text-right text-[12px] text-gonper-muted">
                  Costo estimado del faltante{' '}
                  <span className="text-[13px] font-semibold tabular-nums text-gonper-text">
                    {moneda.format(orden.costoEstimadoTotal)}
                  </span>
                  {orden.tieneSinPrecio && (
                    <span className="block text-[11.5px]">
                      Hay artículos sin precio registrado: el total es parcial.
                    </span>
                  )}
                </p>
                <div className="mt-3 flex flex-col gap-2 border-t border-gonper-border pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[11.5px] text-gonper-muted">
                    Compra solo el faltante de esta requisición, con el
                    proveedor sugerido de cada artículo.
                  </p>
                  <button
                    type="button"
                    onClick={() => onComprar(orden)}
                    disabled={comprandoId === orden.ordenId}
                    className="btn btn-primary w-full justify-center sm:w-auto sm:shrink-0"
                  >
                    <ShoppingCart className="h-4 w-4" strokeWidth={1.75} />
                    {comprandoId === orden.ordenId
                      ? 'Generando compras…'
                      : 'Comprar faltante de esta requisición'}
                  </button>
                </div>
              </>
            )}
          </article>
        )
      })}
    </div>
  )
}

// Fase 1c — "Requisiciones pendientes de surtir" en cards, con el mismo
// estilo visual que las cards de "Por requisición". Los datos de
// % surtible, nº de artículos con faltante y costo estimado vienen
// de faltantesPorOrden, ya calculado en el servidor (sin consultas
// nuevas). Cada card tiene "Abrir requisición" (al detalle) y
// "Ver faltante" (a la vista Por requisición filtrada a esa
// requisición, /compras?orden=<id>).
function RequisicionesPendientesCards({
  requisiciones,
  faltantesPorOrden,
  onVerFaltante,
}: {
  requisiciones: Requisicion[]
  faltantesPorOrden: FaltantePorOrden[]
  onVerFaltante: (ordenId: string) => void
}) {
  const detallePorId = new Map(
    faltantesPorOrden.map((orden) => [orden.ordenId, orden]),
  )

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {requisiciones.map((requisicion) => {
        const detalle = detallePorId.get(requisicion.id)
        return (
          <article
            key={requisicion.id}
            className="card flex flex-col p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">
                {requisicion.clientes?.nombre || 'Cliente desconocido'}
              </h2>
              <Badge tono="warning">
                {requisicion.estado === 'PARCIAL' ? 'Parcial' : 'Pendiente'}
              </Badge>
              <span className="rounded bg-gonper-surface-muted px-1.5 py-0.5 text-[12px] font-semibold text-gonper-text">
                {requisicion.folio}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-gonper-muted">
              Requisición · {fecha.format(new Date(requisicion.created_at))}
            </p>

            {detalle && (
              <div className="mt-3 border-t border-gonper-border pt-3 text-[12.5px]">
                <p>
                  Se puede surtir el{' '}
                  <span className="font-semibold text-gonper-text">
                    {detalle.porcentajeSurtible}%
                  </span>{' '}
                  con el stock actual
                </p>
                {detalle.faltantes.length === 0 ? (
                  <p className="mt-1 text-gonper-success">
                    Sin faltantes: se puede surtir completa.
                  </p>
                ) : (
                  <p className="mt-1 text-gonper-muted">
                    {detalle.faltantes.length}{' '}
                    {detalle.faltantes.length === 1
                      ? 'artículo con faltante'
                      : 'artículos con faltante'}{' '}
                    · Costo estimado del faltante{' '}
                    <span className="font-semibold tabular-nums text-gonper-text">
                      {moneda.format(detalle.costoEstimadoTotal)}
                    </span>
                    {detalle.tieneSinPrecio && (
                      <span className="block text-[11.5px]">
                        Hay artículos sin precio: el total es parcial.
                      </span>
                    )}
                  </p>
                )}
              </div>
            )}

            <div className="mt-auto flex flex-col gap-2 pt-4">
              <Link
                href={`/ordenes/${requisicion.id}`}
                transitionTypes={['nav-forward']}
                className="btn btn-primary w-full justify-center"
              >
                Abrir requisición
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
              {/* "Ver faltante" es un botón, no un Link: estando ya en
                  /compras, un Link a /compras?orden=<id> no remontaba
                  el componente y el estado quedaba en la requisición
                  anterior (parecía no hacer nada). El botón llama a
                  onVerFaltante, que cambia vista + selección. */}
              <button
                type="button"
                onClick={() => onVerFaltante(requisicion.id)}
                className="btn btn-quiet w-full justify-center"
              >
                Ver faltante
              </button>
            </div>
          </article>
        )
      })}
    </div>
  )
}

// Menú "..." de una orden de compra (reutilizable): solo aparece
// para el admin y solo si la orden está Pendiente. Eliminar va
// ANIDADO aquí, no como botón visible en la card: la acción
// principal visible sigue siendo Recibir. El desplegable se abre
// a la derecha (right-0) para no salirse de la pantalla en móvil,
// cierra al pulsar fuera, al pulsar Escape o al elegir una opción.
function MenuOrdenCompra({
  orden,
  onEliminar,
}: {
  orden: OrdenCompra
  onEliminar: (orden: OrdenCompra) => void
}) {
  const [abierto, setAbierto] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!abierto) return

    const alSeñalar = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAbierto(false)
      }
    }

    const alTeclear = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAbierto(false)
    }

    document.addEventListener('pointerdown', alSeñalar)
    document.addEventListener('keydown', alTeclear)

    return () => {
      document.removeEventListener('pointerdown', alSeñalar)
      document.removeEventListener('keydown', alTeclear)
    }
  }, [abierto])

  return (
    <div ref={menuRef} className="relative ml-auto shrink-0">
      <button
        type="button"
        onClick={() => setAbierto((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={`Opciones de la orden de compra ${orden.folio}`}
        className="btn-icon h-11 w-11"
      >
        <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
      </button>

      {abierto && (
        <div
          role="menu"
          className="animate-menu absolute right-0 top-full z-50 mt-1 w-56 rounded-[8px] border border-gonper-border bg-gonper-surface p-1 shadow-[0_18px_44px_-14px_rgba(27,26,24,0.24)]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setAbierto(false)
              onEliminar(orden)
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left text-[13px] text-gonper-danger transition-colors duration-[120ms] hover:bg-gonper-danger-bg/60"
          >
            <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            Eliminar orden de compra
          </button>
        </div>
      )}
    </div>
  )
}

// Card de una orden de compra: se usa dentro del modal de su
// carpeta. Lleva todo lo que llevaba en la lista plana: proveedor,
// estado, folio, fecha y productos, a qué requisición pertenece,
// total estimado, Recibir si está Pendiente y el menú "..." de
// eliminar (solo admin, solo Pendiente).
function TarjetaOrdenCompra({
  orden,
  esAdmin,
  onEliminar,
  onRecibir,
  resaltar = false,
}: {
  orden: OrdenCompra
  esAdmin: boolean
  onEliminar: (orden: OrdenCompra) => void
  onRecibir: (orden: OrdenCompra) => void
  // Orden recién generada: anillo verde para encontrarla de un
  // vistazo dentro de la carpeta (Alex, 2026-11-26).
  resaltar?: boolean
}) {
  return (
    <article
      className={`card flex flex-col p-4 ${
        resaltar ? 'ring-2 ring-gonper-primary' : ''
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-[14.5px] font-semibold tracking-[-0.01em]">
          {orden.proveedores?.nombre || 'Proveedor'}
        </h2>
        <Badge tono={orden.estado === 'RECIBIDA' ? 'success' : 'warning'}>
          {orden.estado === 'RECIBIDA' ? 'Recibida' : 'Pendiente'}
        </Badge>
        <span className="rounded bg-gonper-surface-muted px-1.5 py-0.5 text-[12px] font-semibold text-gonper-text">
          {orden.folio}
        </span>
        {/* Eliminar va anidado en el menú "...", no como botón
            visible: la acción principal de la card sigue siendo
            Recibir. Solo admin y solo si la orden está Pendiente;
            una Recibida no se puede borrar porque el stock ya subió. */}
        {puedeEliminarOrdenCompra(orden.estado, esAdmin) && (
          <MenuOrdenCompra
            orden={orden}
            onEliminar={(ordenElegida) => {
              onEliminar(ordenElegida)
            }}
          />
        )}
      </div>
      <p className="mt-1 text-[12px] text-gonper-muted">
        {fecha.format(new Date(orden.created_at))} ·{' '}
        {orden.orden_compra_items?.length || 0}{' '}
        {orden.orden_compra_items?.length === 1 ? 'producto' : 'productos'}
      </p>
      {orden.requisicion ? (
        <p className="mt-1 text-[12.5px]">
          Para{' '}
          <Link
            href={`/ordenes/${orden.requisicion.id}`}
            transitionTypes={['nav-forward']}
            className="font-semibold text-gonper-primary hover:underline"
          >
            {orden.requisicion.folio}
          </Link>{' '}
          · {orden.requisicion.clienteNombre}
        </p>
      ) : (
        <p className="mt-1 text-[12.5px] text-gonper-muted">
          Sin requisición vinculada
        </p>
      )}

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-gonper-border pt-3">
        <div>
          <p className="text-[10.5px] font-medium uppercase tracking-[0.1em] text-gonper-muted">
            Total estimado
          </p>
          <p className="mt-0.5 text-[15px] font-semibold tabular-nums">
            {moneda.format(Number(orden.total_estimado))}
          </p>
        </div>

        {orden.estado === 'PENDIENTE' && (
          <button
            type="button"
            onClick={() => onRecibir(orden)}
            className="btn btn-primary shrink-0"
          >
            <Truck className="h-4 w-4" strokeWidth={1.75} />
            Recibir
          </button>
        )}
      </div>
    </article>
  )
}

export default function ComprasClient({
  faltantes,
  proveedores,
  ordenesCompra,
  requisiciones,
  faltantesPorOrden,
  ordenIdInicial,
  comprarInicial = false,
  esAdmin = false,
}: {
  faltantes: Faltante[]
  proveedores: Proveedor[]
  ordenesCompra: OrdenCompra[]
  requisiciones: Requisicion[]
  faltantesPorOrden: FaltantePorOrden[]
  ordenIdInicial?: string
  comprarInicial?: boolean
  esAdmin?: boolean
}) {
  const router = useRouter()
  // Fase 1 — Vista por requisición: si se llega con ?orden=<id> (desde el
  // detalle de una requisición), se abre directamente en "Por requisición" con
  // esa card seleccionada.
  const ordenInicialValida =
    ordenIdInicial &&
    faltantesPorOrden.some((orden) => orden.ordenId === ordenIdInicial)
      ? ordenIdInicial
      : undefined

  // Secciones aparte: cada vista vive en su pestaña. Con ?orden= se
  // aterriza en Sugerencias (donde está "Por requisición"); sin él,
  // en Requisiciones, que es por donde empieza el día.
  const [tab, setTab] = useState<'requisiciones' | 'sugerencias' | 'ordenes'>(
    ordenInicialValida ? 'sugerencias' : 'requisiciones',
  )
  const [vista, setVista] = useState<'general' | 'por-orden'>(
    ordenInicialValida ? 'por-orden' : 'general',
  )
  const [ordenesSeleccionadas, setOrdenesSeleccionadas] = useState<string[]>(
    ordenInicialValida ? [ordenInicialValida] : [],
  )

  // Corrección "Ver faltante": ComprasClient se monta una sola vez y
  // el useState inicial no se actualiza cuando cambia ?orden=<id>
  // estando ya en /compras (el Link de "Ver faltante" navega a la
  // misma ruta con otro parámetro, así que el estado quedaba en la
  // requisición anterior y parecía que el botón no hacía nada). La
  // sincronización se hace en el evento verFaltante (abajo), no en
  // un efecto: llamar a setState dentro de un efecto es un
  // anti-patrón de React y lo rechaza el lint. Este efecto solo
  // hace scroll hasta LA CARD de esa requisición cuando cambia
  // (Alex, 2026-11-26: antes bajaba solo al inicio de la sección
  // y la card se perdía entre todas las demás).
  const porRequisicionRef = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    if (!ordenInicialValida) return
    const t = window.setTimeout(() => {
      const card = document.getElementById(`req-card-${ordenInicialValida}`)
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      porRequisicionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 60)
    return () => window.clearTimeout(t)
  }, [ordenInicialValida])

  const toggleOrdenSeleccionada = (ordenId: string) => {
    setErrorMsg('')
    setOrdenesSeleccionadas((prev) => {
      if (prev.includes(ordenId)) {
        return prev.filter((id) => id !== ordenId)
      }
      return [...prev, ordenId]
    })
    // La selección cambia el faltante consolidado, así que se limpian
    // los productos ya elegidos para comprar y se vuelve a elegir.
    setItemsSeleccionados({})
  }

  // Fase 1 — El faltante consolidado se recalcula solo para las
  // requisiciones seleccionadas (2 o más, sin tope). El stock se
  // descuenta una sola vez por producto, no una vez por requisición,
  // y también se descuenta lo que ya viene en camino vinculado a las
  // elegidas, para no volver a comprar lo que ya se pidió.
  const faltantesAMostrar: Faltante[] = (() => {
    if (ordenesSeleccionadas.length === 0) return faltantes
    const seleccionadas = faltantesPorOrden.filter((orden) =>
      ordenesSeleccionadas.includes(orden.ordenId),
    )
    const productosMap = new Map(
      seleccionadas
        .flatMap((orden) => orden.demanda)
        .map((d) => [d.productoId, d.enStock] as const),
    )
    const enCaminoSeleccionado = sumarEnCaminoDeOrdenes(seleccionadas)
    const consolidado = consolidarFaltantesSeleccionados({
      ordenes: seleccionadas.map((orden) => ({
        items: orden.demanda.map((d) => ({
          productoId: d.productoId,
          cantidadSolicitada: d.pendiente,
          cantidadSurtida: 0,
        })),
      })),
      productos: new Map(
        [...productosMap.entries()].map(([id, stockActual]) => [
          id,
          { id, nombre: '', sku: '', unidadMedida: null, stockActual },
        ]),
      ),
      enCamino: enCaminoSeleccionado,
    })
    const porId = new Map(consolidado.map((f) => [f.productoId, f.faltante]))
    return faltantes
      .filter((f) => porId.has(f.id))
      .map((f) => ({ ...f, faltante: porId.get(f.id) ?? f.faltante }))
  })()

  const [itemsSeleccionados, setItemsSeleccionados] = useState<
    Record<string, { proveedorId: string; cantidad: number; precio: number }>
  >({})
  const [generandoProveedor, setGenerandoProveedor] = useState<string | null>(
    null,
  )

  // "Ver faltante" estando ya en /compras: cambia a la vista
  // "Por requisición", selecciona esa requisición y baja hasta SU
  // card (no al inicio de la sección, donde se perdía entre todas).
  // También actualiza la URL (?orden=<id>) para que se pueda
  // compartir y el botón Atrás funcione. Es un evento, no un efecto.
  const verFaltante = (ordenId: string) => {
    setErrorMsg('')
    setTab('sugerencias')
    setVista('por-orden')
    setOrdenesSeleccionadas([ordenId])
    setItemsSeleccionados({})
    router.push(`/compras?orden=${ordenId}`, {
      transitionTypes: ['nav-section'],
    })
    window.setTimeout(() => {
      const card = document.getElementById(`req-card-${ordenId}`)
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'start' })
        return
      }
      porRequisicionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }, 60)
  }

  const [exportandoPdf, setExportandoPdf] = useState(false)
  // Nombre del archivo del PDF de faltantes (Alex, 2026-12-09): el
  // usuario puede cambiarlo antes de descargar; por defecto sale el
  // nombre actual.
  const [nombreArchivoFaltantes, setNombreArchivoFaltantes] = useState(() =>
    nombreArchivoPdf('faltantes-gonper', new Date()),
  )

  // Exportar los faltantes a PDF: el mismo faltante consolidado que
  // se ve en la vista General (respetando la selección de
  // requisiciones), con proveedor, precio y total estimado. La
  // librería se importa dentro del clic para no cargarla al abrir
  // Compras.
  const exportarFaltantesPdf = async () => {
    if (exportandoPdf || faltantesAMostrar.length === 0) return
    setErrorMsg('')
    setExportandoPdf(true)
    try {
      const alcance =
        ordenesSeleccionadas.length === 0
          ? 'Todas las requisiciones activas'
          : `Solo: ${ordenesSeleccionadas
              .map((id) => {
                const orden = faltantesPorOrden.find((o) => o.ordenId === id)
                return orden ? `${orden.folio} (${orden.clienteNombre})` : id
              })
              .join(', ')}`
      const { filas, totalEstimado, sinPrecio } = armarFilasFaltantesPdf({
        faltantes: faltantesAMostrar,
        seleccionados: itemsSeleccionados,
        proveedores,
      })
      await generarPdfFaltantes({
        filas,
        totalEstimado,
        sinPrecio,
        alcance,
        fecha: new Date(),
        nombreArchivo: normalizarNombreArchivoPdf(
          nombreArchivoFaltantes,
          nombreArchivoPdf('faltantes-gonper', new Date()),
        ),
      })
    } catch {
      // El fallo es local (generar el PDF) y se muestra al usuario;
      // no se relanza para no romper la vista ni se registra, porque
      // no hay nada del servidor que diagnosticar.
      setErrorMsg('No se pudo generar el PDF. Vuelve a intentarlo.')
    } finally {
      setExportandoPdf(false)
    }
  }

  const [ordenActiva, setOrdenActiva] = useState<OrdenCompra | null>(null)
  const [cantidadesRecibidas, setCantidadesRecibidas] = useState<
    Record<string, number>
  >({})
  const [isReceiving, setIsReceiving] = useState(false)
  const [errorRecepcion, setErrorRecepcion] = useState('')

  // Carpeta abierta en la pestaña "Órdenes de compra": el id de la
  // requisición del grupo, o 'sin-requisicion'. La carpeta se deriva
  // de ordenesCompra en cada render, así que si una orden se recibe
  // o se elimina con el modal abierto, el contenido se actualiza
  // solo; si la carpeta queda vacía, el modal se cierra solo.
  const [carpetaAbiertaId, setCarpetaAbiertaId] = useState<string | null>(
    null,
  )

  // Órdenes recién generadas (Alex, 2026-11-26): al confirmar la
  // compra se salta a la pestaña "Órdenes de compra" y se abre la
  // carpeta de esa requisición con las órdenes nuevas resaltadas,
  // para no tener que buscarlas entre todas. Se limpian al cerrar
  // la carpeta.
  const [ordenesGeneradasIds, setOrdenesGeneradasIds] = useState<string[]>(
    [],
  )
  const cerrarCarpeta = () => {
    setCarpetaAbiertaId(null)
    setOrdenesGeneradasIds([])
  }

  // Eliminar una orden de compra (solo admin, solo Pendiente, desde
  // el menú "..." de la card). El ConfirmDialog pide confirmación;
  // la acción del servidor devuelve el resultado, no lanza, para
  // que el mensaje real llegue al teléfono.
  const [ordenAEliminar, setOrdenAEliminar] = useState<OrdenCompra | null>(
    null,
  )
  const [isDeleting, setIsDeleting] = useState(false)
  const [errorEliminar, setErrorEliminar] = useState('')

  const handleEliminarOrdenCompra = async () => {
    if (!ordenAEliminar || isDeleting) return

    setIsDeleting(true)
    setErrorEliminar('')

    const res = await eliminarOrdenCompra(ordenAEliminar.id)

    if (!res.success) {
      setErrorEliminar(res.error)
      setIsDeleting(false)
      return
    }

    const folio = ordenAEliminar.folio
    setOrdenAEliminar(null)
    setIsDeleting(false)
    setMensaje(`Orden de compra ${folio} eliminada.`)
    router.refresh()
  }

  const [mensaje, setMensaje] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const handleSelectProveedor = (
    productoId: string,
    proveedorId: string,
    faltante: number,
  ) => {
    if (!proveedorId) {
      setItemsSeleccionados((prev) => {
        const nuevos = { ...prev }
        delete nuevos[productoId]
        return nuevos
      })
      return
    }

    const proveedor = proveedores.find((item) => item.id === proveedorId)
    const relacion = (proveedor?.producto_proveedores || []).find(
      (item) => item.producto_id === productoId,
    )

    setItemsSeleccionados((prev) => ({
      ...prev,
      [productoId]: {
        proveedorId,
        cantidad: prev[productoId]?.cantidad ?? faltante,
        precio: Number(relacion?.precio_unitario) || 0,
      },
    }))
  }

  const handleCantidad = (productoId: string, cantidad: number) => {
    setItemsSeleccionados((prev) => {
      if (!prev[productoId]) return prev
      return {
        ...prev,
        [productoId]: { ...prev[productoId], cantidad },
      }
    })
  }

  const handleGenerarTodas = async () => {
    if (proveedoresSeleccionados.length === 0) {
      setErrorMsg('Selecciona al menos un producto y su proveedor.')
      return
    }

    setGenerandoProveedor('todos')
    setMensaje('')
    setErrorMsg('')

    const generadas: string[] = []
    const productosGenerados: string[] = []
    const errores: string[] = []

    for (const proveedorId of proveedoresSeleccionados) {
      const itemsDelProveedor = Object.entries(itemsSeleccionados)
        .filter(([, data]) => data.proveedorId === proveedorId)
        .map(([productoId, data]) => ({
          producto_id: productoId,
          cantidad: data.cantidad,
          precio: data.precio,
        }))

      if (itemsDelProveedor.length === 0) continue

      const proveedor = proveedores.find((item) => item.id === proveedorId)
      try {
        const res = await generarOrdenCompra(proveedorId, itemsDelProveedor)
        generadas.push(res.folio)
        productosGenerados.push(...itemsDelProveedor.map((item) => item.producto_id))
      } catch (error) {
        const detalle = error instanceof Error ? error.message : 'No se pudo generar la orden de compra.'
        errores.push((proveedor?.nombre || 'Proveedor') + ': ' + detalle)
      }
    }

    if (productosGenerados.length > 0) {
      setItemsSeleccionados((prev) => {
        const nuevos = { ...prev }
        productosGenerados.forEach((productoId) => delete nuevos[productoId])
        return nuevos
      })
      router.refresh()
    }

    if (errores.length > 0) {
      const resumen = generadas.length > 0
        ? 'Se generaron ' + generadas.length + ' órdenes de compra (' + generadas.join(', ') + '). '
        : ''
      setErrorMsg(resumen + 'Errores: ' + errores.join(' | '))
    } else if (generadas.length > 0) {
      setMensaje('Compras generadas: ' + generadas.join(', ') + '.')
    }

    setGenerandoProveedor(null)
  }

  // Fase 1b — Comprar el faltante de UNA requisición desde su card.
  // Agrupa por proveedor sugerido y genera una orden de compra por
  // proveedor, solo con artículos con precio. Los sin precio NO se
  // compran: se avisan en el diálogo para pedirlos por WhatsApp.
  // Con &comprar=1 (botón "Ir a Compras por el faltante" del detalle
  // de la requisición) el diálogo de compra de ESA requisición abre
  // directo, sin buscarla. Misma guarda que abrirCompraRequisicion:
  // sin faltantes no hay nada que comprar y no se abre.
  const [requisicionAComprar, setRequisicionAComprar] =
    useState<FaltantePorOrden | null>(() => {
      if (!comprarInicial || !ordenInicialValida) return null
      const orden = faltantesPorOrden.find(
        (o) => o.ordenId === ordenInicialValida,
      )
      return orden && orden.faltantes.length > 0 ? orden : null
    })
  const [comprandoRequisicionId, setComprandoRequisicionId] = useState<
    string | null
  >(null)
  // LOAD & SUCCESS (reel "Button Part 7" de ui_motion_prompts, Alex
  // 2026-11-27): el botón ya mostró el spinner encogido a círculo y
  // ahora muestra la palomita antes de saltar a la carpeta.
  const [compraExitosa, setCompraExitosa] = useState(false)
  const [errorCompra, setErrorCompra] = useState('')

  // Comprar+recibir: en la operación de Alex el proveedor entrega al
  // momento, así que por defecto la compra también se recibe y el
  // stock sube de inmediato (si no, Confirmar solo genera órdenes
  // Pendientes y al ir a surtir sigue diciendo que no hay stock).
  // Desactivado, queda como antes: Pendiente, para recibir después
  // desde la pestaña "Órdenes de compra".
  const [recibirAlComprar, setRecibirAlComprar] = useState(true)

  const compraRequisicion = requisicionAComprar
    ? agruparCompraPorProveedor(requisicionAComprar.faltantes)
    : null

  // Compra parcial por checkboxes (Alex, 2026-11-20): los artículos
  // que Alex DESMARCA en el diálogo no se compran esta vez y quedan
  // como faltante para la próxima. Al abrir, todos vienen marcados
  // (el comportamiento de antes). Se guarda lo desmarcado — y no lo
  // marcado — para no tener que inicializar nada al abrir el diálogo
  // (también abre directo con ?orden=<id>&comprar=1).
  const [compraDesmarcados, setCompraDesmarcados] = useState<
    ReadonlySet<string>
  >(new Set())

  // Artículos con precio de esta compra, cuáles van marcados y los
  // grupos ya filtrados (solo lo marcado, subtotales recalculados).
  const compraTodosConPrecio = compraRequisicion
    ? compraRequisicion.grupos.flatMap((grupo) =>
        grupo.items.map((item) => item.productoId),
      )
    : []
  const compraMarcados = new Set(
    compraTodosConPrecio.filter((id) => !compraDesmarcados.has(id)),
  )
  const compraGruposVisibles = compraRequisicion
    ? filtrarCompraSeleccionada(compraRequisicion.grupos, compraMarcados)
    : []
  const compraTotalVisible = compraGruposVisibles.reduce(
    (acc, grupo) => acc + grupo.subtotal,
    0,
  )
  const compraTodosMarcados =
    compraTodosConPrecio.length > 0 &&
    compraTodosConPrecio.every((id) => compraMarcados.has(id))

  const alternarItemCompra = (productoId: string) => {
    setCompraDesmarcados((prev) => {
      const nuevos = new Set(prev)
      if (nuevos.has(productoId)) nuevos.delete(productoId)
      else nuevos.add(productoId)
      return nuevos
    })
  }

  const alternarGrupoCompra = (grupo: GrupoCompraProveedor) => {
    const ids = grupo.items.map((item) => item.productoId)
    const todosMarcados = ids.every((id) => !compraDesmarcados.has(id))
    setCompraDesmarcados((prev) => {
      const nuevos = new Set(prev)
      if (todosMarcados) ids.forEach((id) => nuevos.add(id))
      else ids.forEach((id) => nuevos.delete(id))
      return nuevos
    })
  }

  const alternarTodaCompra = () => {
    if (compraTodosMarcados) {
      setCompraDesmarcados(new Set(compraTodosConPrecio))
    } else {
      setCompraDesmarcados(new Set())
    }
  }

  // Fase 1c ampliada — aviso previo: compras Pendientes que ya existen
  // para esta requisición, para que Alex las vea antes de confirmar.
  // El bloqueo del duplicado exacto lo hace el servidor.
  const comprasPendientesRequisicion = requisicionAComprar
    ? ordenesCompra.filter(
        (orden) =>
          orden.estado === 'PENDIENTE' &&
          orden.requisicion?.id === requisicionAComprar.ordenId,
      )
    : []

  const abrirCompraRequisicion = (orden: FaltantePorOrden) => {
    if (orden.faltantes.length === 0) return
    setErrorCompra('')
    // Al abrir, todos los artículos vienen marcados.
    setCompraDesmarcados(new Set())
    setRequisicionAComprar(orden)
  }

  const confirmarCompraRequisicion = async () => {
    if (!requisicionAComprar || !compraRequisicion) return
    // Compra parcial: solo se generan órdenes de lo marcado.
    const { sinPrecio } = compraRequisicion
    const grupos = compraGruposVisibles
    if (grupos.length === 0) {
      setErrorCompra(
        compraRequisicion.grupos.length === 0
          ? 'Ningún artículo tiene precio registrado: pídelos por WhatsApp. No se generó ninguna compra.'
          : 'Elige al menos un artículo para comprar.',
      )
      return
    }

    setComprandoRequisicionId(requisicionAComprar.ordenId)
    setErrorCompra('')
    setMensaje('')

    const generadas: string[] = []
    const generadasIds: string[] = []
    const recibidas: string[] = []
    const errores: string[] = []
    for (const grupo of grupos) {
      try {
        const res = await generarOrdenCompra(
          grupo.proveedorId,
          grupo.items.map((item) => ({
            producto_id: item.productoId,
            cantidad: item.cantidad,
            precio: item.precioUnitario,
          })),
          // Fase 1c ampliada: vincular la compra a esta requisición.
          requisicionAComprar.ordenId,
        )
        generadas.push(`${grupo.proveedorNombre} (${res.folio})`)
        generadasIds.push(res.id)

        // Comprar+recibir: si el checkbox está activado, la mercancía
        // se recibe en el mismo paso con la RPC existente
        // (transaccional, sube el stock). Si recibir falla, la compra
        // YA quedó generada pero NO se marca como recibida: se avisa
        // con error y queda Pendiente para recibirla después desde la
        // pestaña "Órdenes de compra".
        if (recibirAlComprar) {
          const itemsRecepcion = construirItemsRecepcion(
            res.items ?? [],
            grupo.items.map((item) => ({
              productoId: item.productoId,
              cantidad: item.cantidad,
            })),
          )
          if (itemsRecepcion.length === 0) {
            errores.push(
              `${grupo.proveedorNombre}: la compra se generó (${res.folio}) pero no se pudo recibir porque la orden no devolvió sus artículos. Recíbela desde la pestaña "Órdenes de compra".`,
            )
          } else {
            // recibirMercancia DEVUELVE el resultado, no lanza: hay
            // que leer `success`, si no un fallo se daría por recibido.
            const resRecibir = await recibirMercancia(res.id, itemsRecepcion)
            if (!resRecibir.success) {
              errores.push(
                `${grupo.proveedorNombre}: la compra se generó (${res.folio}) pero NO se recibió ni subió el stock: ${resRecibir.error} Recíbela desde la pestaña "Órdenes de compra".`,
              )
            } else {
              recibidas.push(`${grupo.proveedorNombre} (${res.folio})`)
            }
          }
        }
      } catch (error) {
        const detalle =
          error instanceof Error
            ? error.message
            : 'No se pudo generar la orden de compra.'
        errores.push(`${grupo.proveedorNombre}: ${detalle}`)
      }
    }

    setComprandoRequisicionId(null)

    if (generadas.length > 0) {
      const avisoSinPrecio =
        sinPrecio.length > 0
          ? ` ${sinPrecio.length} ${
              sinPrecio.length === 1 ? 'artículo' : 'artículos'
            } sin precio no se compraron (${sinPrecio
              .map((item) => item.nombre)
              .join(', ')}): pídelos por WhatsApp.`
          : ''
      const avisoRecibido =
        recibidas.length > 0
          ? ` Mercancía recibida y stock actualizado (${recibidas.join(', ')}): ya puedes surtir esta requisición.`
          : ''
      setMensaje(
        `Compras generadas para ${requisicionAComprar.folio}: ${generadas.join(', ')}.${avisoRecibido}${avisoSinPrecio}`,
      )
      if (errores.length === 0) {
        // LOAD & SUCCESS (reel "Button Part 7" de ui_motion_prompts,
        // Alex 2026-11-27): la píldora ya se encogió a círculo con
        // el spinner; ahora muestra la palomita ~800 ms antes de
        // saltar, para que el éxito se vea y no sea un parpadeo. El
        // salto directo (Alex, 2026-11-26) va dentro del temporizador:
        // pestaña "Órdenes de compra" + carpeta de la requisición
        // abierta con las órdenes nuevas resaltadas, para no
        // buscarlas entre todas. Se reemplaza la URL para soltar
        // ?orden=&comprar=1 y que un recargar no reabra el diálogo;
        // el replace recarga los datos del servidor (la orden nueva
        // ya viene en ordenesCompra y la carpeta se abre sola al
        // aparecer). Con errores no se salta: el diálogo queda
        // abierto con el aviso.
        setCompraExitosa(true)
        const reqId = requisicionAComprar.ordenId
        window.setTimeout(() => {
          setOrdenesGeneradasIds(generadasIds)
          setTab('ordenes')
          setCarpetaAbiertaId(reqId)
          router.replace('/compras', { transitionTypes: ['nav-section'] })
          setRequisicionAComprar(null)
          setCompraDesmarcados(new Set())
          setCompraExitosa(false)
        }, 800)
      } else {
        router.refresh()
      }
    }
    if (errores.length > 0) {
      // Se deja el diálogo abierto para que el aviso (p. ej. el
      // bloqueo por duplicado) se vea; si no hay errores, el
      // temporizador de arriba cierra el diálogo tras la palomita.
      setErrorCompra(
        (generadas.length > 0
          ? 'Se generaron algunas compras. '
          : 'No se pudo generar la compra. ') +
          'Errores: ' +
          errores.join(' | '),
      )
    }
  }

  const abrirRecepcion = (orden: OrdenCompra) => {
    setOrdenActiva(orden)
    setErrorRecepcion('')
    const inicial: Record<string, number> = {}
    ;(orden.orden_compra_items || []).forEach((item) => {
      // Lo que falta por llegar, no el total pedido: antes se
      // pre-llenaba la cantidad completa y al volver a recibir una
      // orden parcial la RPC lo rechazaba con «supera lo
      // solicitado» (la RPC acumula con tope y no duplica stock,
      // auditada 2026-12-01), un error confuso para quien solo
      // quería registrar lo que llegó. Con lo restante, el segundo
      // recibo entra directo.
      inicial[item.id] = restantePorRecibir(Number(item.cantidad_solicitada), Number(item.cantidad_recibida ?? 0))
    })
    setCantidadesRecibidas(inicial)
  }

  const handleRecibir = async () => {
    if (!ordenActiva) return

    const itemsAEntregar = (ordenActiva.orden_compra_items || [])
      .map((item) => ({
        id: item.id,
        producto_id: item.productos?.id,
        cantidad_recibida: cantidadesRecibidas[item.id] || 0,
      }))
      .filter((item) => item.cantidad_recibida > 0 && item.producto_id)

    if (itemsAEntregar.length === 0) {
      setErrorRecepcion('Ingresa al menos una cantidad recibida.')
      return
    }

    setIsReceiving(true)
    setErrorRecepcion('')

    try {
      const resRecibir = await recibirMercancia(
        ordenActiva.id,
        itemsAEntregar as Parameters<typeof recibirMercancia>[1],
      )
      if (!resRecibir.success) {
        setErrorRecepcion(resRecibir.error)
        return
      }
      setMensaje(`Mercancía de ${ordenActiva.folio} recibida y stock actualizado.`)
      setOrdenActiva(null)
      router.refresh()
    } catch (error) {
      setErrorRecepcion(
        error instanceof Error ? error.message : 'No se pudo recibir la mercancía.',
      )
    } finally {
      setIsReceiving(false)
    }
  }

  const seleccionados = Object.keys(itemsSeleccionados).length
  const proveedoresSeleccionados = Array.from(
    new Set(Object.values(itemsSeleccionados).map((item) => item.proveedorId)),
  )

  // Carpetas de órdenes de compra (estilo carpetas de Android): un
  // grupo por requisición, y al final el grupo "Sin requisición"
  // para las compras viejas o generadas desde la vista General.
  // Una carpeta sin órdenes no se muestra: Alex está borrando las
  // 21 compras viejas sin requisición en Supabase, así que esa
  // carpeta desaparecerá sola cuando se quede vacía (y si el modal
  // estaba abierto en ella, se cierra solo).
  const gruposCompras: GrupoComprasPorRequisicion<OrdenCompra>[] =
    agruparComprasPorRequisicion(ordenesCompra).filter(
      (grupo) => grupo.ordenes.length > 0,
    )
  const carpetaAbierta =
    carpetaAbiertaId === null
      ? null
      : (gruposCompras.find(
          (grupo) =>
            (grupo.requisicion?.id ?? 'sin-requisicion') ===
            carpetaAbiertaId,
        ) ?? null)

  return (
    <div className="mx-auto max-w-[1180px] pb-6">
      <PageHeader
        eyebrow={`${faltantesAMostrar.length} ${
          faltantesAMostrar.length === 1 ? 'producto por reponer' : 'productos por reponer'
        }`}
        title="Compras"
      />

      {/* Pestañas fijas (Alex, 2026-11-25): el menú de Compras queda
          pegado arriba al bajar, para cambiar de pestaña sin volver
          hasta arriba. El contenedor de scroll es el <main> del
          layout, así que el sticky es contra él; el fondo sólido y
          los márgenes negativos cubren el padding del <main> para
          que al quedar fijo se vea como una barra y no se transparente
          el contenido que pasa por debajo. Solo las pestañas quedan
          fijas; el título se va al bajar para no comer pantalla.
          El top negativo compensa el pt-6 (móvil) / pt-8 (escritorio)
          del <main>: sin él quedaba una franja de ~40 px arriba de la
          barra por la que se colaba el contenido al bajar. */}
      <div className="sticky top-[-1.5rem] z-20 -mx-5 bg-gonper-bg px-5 pb-3 pt-4 md:-mx-8 md:top-[-2rem] md:px-8">
        <div className="flex w-full rounded-[6px] border border-gonper-border bg-gonper-surface p-1 sm:inline-flex sm:w-auto">
        <button
          type="button"
          onClick={() => setTab('requisiciones')}
          className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[4px] px-2 py-2 text-[12.5px] font-medium transition-colors duration-[120ms] sm:flex-none sm:px-3.5 ${
            tab === 'requisiciones'
              ? 'bg-gonper-primary text-gonper-on-primary'
              : 'text-gonper-muted hover:text-gonper-text'
          }`}
        >
          Requisiciones
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${
              tab === 'requisiciones'
                ? 'bg-gonper-text/10 text-gonper-on-primary'
                : 'bg-gonper-surface-muted text-gonper-muted'
            }`}
          >
            {requisiciones.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('sugerencias')}
          className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[4px] px-2 py-2 text-[12.5px] font-medium transition-colors duration-[120ms] sm:flex-none sm:px-3.5 ${
            tab === 'sugerencias'
              ? 'bg-gonper-primary text-gonper-on-primary'
              : 'text-gonper-muted hover:text-gonper-text'
          }`}
        >
          Sugerencias
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${
              tab === 'sugerencias'
                ? 'bg-gonper-text/10 text-gonper-on-primary'
                : 'bg-gonper-surface-muted text-gonper-muted'
            }`}
          >
            {faltantesAMostrar.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('ordenes')}
          className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[4px] px-2 py-2 text-[12.5px] font-medium transition-colors duration-[120ms] sm:flex-none sm:px-3.5 ${
            tab === 'ordenes'
              ? 'bg-gonper-primary text-gonper-on-primary'
              : 'text-gonper-muted hover:text-gonper-text'
          }`}
        >
          Órdenes de compra
          <span
            className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${
              tab === 'ordenes'
                ? 'bg-gonper-text/10 text-gonper-on-primary'
                : 'bg-gonper-surface-muted text-gonper-muted'
            }`}
          >
            {ordenesCompra.length}
          </span>
        </button>
        </div>
      </div>

      {(mensaje || errorMsg) && (
        <div
          className={`mt-4 flex items-start gap-2 rounded-[6px] border px-3.5 py-3 text-[12.5px] ${
            mensaje
              ? 'border-gonper-success-border bg-gonper-success-bg text-gonper-success'
              : 'border-gonper-danger-border bg-gonper-danger-bg text-gonper-danger'
          }`}
        >
          {mensaje ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
          )}
          <p className="flex-1">{mensaje || errorMsg}</p>
          <button
            type="button"
            onClick={() => {
              setMensaje('')
              setErrorMsg('')
            }}
            className="shrink-0 opacity-70 transition-opacity hover:opacity-100"
            aria-label="Cerrar aviso"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {tab === 'requisiciones' && (
        <div key="requisiciones" className="mt-4">
          <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-[14px] font-semibold tracking-[-0.01em]">
              Requisiciones pendientes de surtir
            </p>
            <p className="mt-0.5 text-[11.5px] text-gonper-muted">
              Acceso directo a las requisiciones de tus clientes.
            </p>
          </div>
          <Badge tono={requisiciones.length > 0 ? 'warning' : 'success'}>
            {requisiciones.length}
          </Badge>
        </div>

        {requisiciones.length === 0 ? (
          <div className="card px-4 py-5">
            <p className="text-[12.5px] text-gonper-muted">
              No hay requisiciones pendientes de surtir.
            </p>
          </div>
        ) : (
          <RequisicionesPendientesCards
            requisiciones={requisiciones}
            faltantesPorOrden={faltantesPorOrden}
            onVerFaltante={verFaltante}
          />
        )}
          </section>
        </div>
      )}

      {tab === 'sugerencias' && (
        // Espacio para el botón flotante global (+) en móvil: el FAB
        // mide 56 px y su borde superior queda a 138 px del borde
        // inferior (66 px de la barra + 1 rem), pero el <main> del
        // layout solo da pb-28 (112 px), así que sin esto los últimos
        // 26 px de la lista — el «Cantidad a pedir» de la última
        // tarjeta — quedan debajo del botón (Alex, 2026-12-08). Con
        // pb-12 el contenido llega a 160 px y sube por encima del
        // botón con 22 px de aire; en escritorio no cambia nada.
        <div key="sugerencias" ref={porRequisicionRef} className="mt-4 scroll-mt-4 pb-12 md:pb-0">
          {/* Fase 1 — General: faltante consolidado de todas las requisiciones.
              Por requisición: una card por requisición activa para elegir cuáles
              surtir hoy (las seleccionadas). */}
          {/* Vista General / Por requisición + exportar el faltante
              consolidado a PDF (el mismo que se ve en General).
              En teléfono van apilados (selector arriba, botón abajo):
              en una sola fila se veían encimados, y el botón verde
              pegado al segmento verde del selector se leía como un
              solo bloque. Por eso el botón es discreto (btn-quiet)
              y cada uno ocupa su propio renglón. */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div className="flex w-full rounded-[6px] border border-gonper-border bg-gonper-surface p-1 sm:inline-flex sm:w-auto">
            <button
              type="button"
              onClick={() => setVista('general')}
              className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[4px] px-2 py-2 text-[12.5px] font-medium transition-colors duration-[120ms] sm:flex-none sm:px-3.5 ${
                vista === 'general'
                  ? 'bg-gonper-primary text-gonper-on-primary'
                  : 'text-gonper-muted hover:text-gonper-text'
              }`}
            >
              General
            </button>
            <button
              type="button"
              onClick={() => setVista('por-orden')}
              className={`flex min-h-11 flex-1 items-center justify-center gap-2 rounded-[4px] px-2 py-2 text-[12.5px] font-medium transition-colors duration-[120ms] sm:flex-none sm:px-3.5 ${
                vista === 'por-orden'
                  ? 'bg-gonper-primary text-gonper-on-primary'
                  : 'text-gonper-muted hover:text-gonper-text'
              }`}
            >
              Por requisición
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10.5px] tabular-nums ${
                  vista === 'por-orden'
                    ? 'bg-gonper-text/10 text-gonper-on-primary'
                    : 'bg-gonper-surface-muted text-gonper-muted'
                }`}
              >
                {faltantesPorOrden.length}
              </span>
            </button>
            </div>
            {faltantesAMostrar.length > 0 && (
              <button
                type="button"
                onClick={exportarFaltantesPdf}
                disabled={exportandoPdf}
                className="btn btn-quiet w-full justify-center sm:w-auto"
              >
                {exportandoPdf ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    strokeWidth={2}
                    aria-label="Generando PDF"
                  />
                ) : (
                  <Download className="h-4 w-4" strokeWidth={2} />
                )}
                {exportandoPdf ? 'Generando…' : 'Exportar PDF'}
              </button>
            )}
          </div>

          {/* Nombre del archivo del PDF (Alex, 2026-12-09): se puede
              cambiar antes de descargar; por defecto sale el nombre
              actual. Va debajo del botón para no moverlo de lugar. */}
          {faltantesAMostrar.length > 0 && (
            <div className="mb-4 flex flex-col gap-1.5 sm:max-w-md">
              <label htmlFor="nombre-pdf-faltantes" className="field-label">
                Nombre del archivo PDF
              </label>
              <input
                id="nombre-pdf-faltantes"
                type="text"
                className="field"
                value={nombreArchivoFaltantes}
                onChange={(event) =>
                  setNombreArchivoFaltantes(event.target.value)
                }
              />
            </div>
          )}

          {ordenesSeleccionadas.length > 0 && (
            <div className="mt-3 mb-4 flex flex-col gap-2 rounded-[6px] border border-gonper-warning-border bg-gonper-warning-bg px-3.5 py-3 text-[12.5px] text-gonper-warning sm:flex-row sm:items-center sm:justify-between">
              <p>
                Faltante calculado solo para{' '}
                <span className="font-semibold">
                  {ordenesSeleccionadas.length === 1
                    ? '1 requisición seleccionada'
                    : `${ordenesSeleccionadas.length} requisiciones seleccionadas`}
                </span>
                . Cambia a la vista General para comprar solo eso.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOrdenesSeleccionadas([])
                  setItemsSeleccionados({})
                }}
                className="btn btn-quiet w-full shrink-0 justify-center sm:w-auto"
              >
                Limpiar selección
              </button>
            </div>
          )}

          {vista === 'por-orden' ? (
            <PorOrdenCards
              ordenes={faltantesPorOrden}
              seleccionadas={ordenesSeleccionadas}
              onToggle={toggleOrdenSeleccionada}
              onComprar={abrirCompraRequisicion}
              comprandoId={comprandoRequisicionId}
            />
          ) : faltantesAMostrar.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<CheckCircle2 className="h-6 w-6" strokeWidth={1.5} />}
                title="Sin faltantes"
                description="El inventario cubre la demanda de las requisiciones activas."
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 md:hidden">
                {faltantesAMostrar.map((producto) => {
                  const seleccion = itemsSeleccionados[producto.id]
                  const opciones = proveedores.filter((proveedor) =>
                    (proveedor.producto_proveedores || []).some(
                      (relacion) => relacion.producto_id === producto.id,
                    ),
                  )

                  return (
                    <article key={producto.id} className="card min-w-0 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-[14.5px] font-semibold leading-snug tracking-[-0.01em]">
                            {producto.nombre}
                          </h2>
                          <p className="mt-1 font-mono text-[11.5px] text-gonper-muted">
                            {producto.sku}
                          </p>
                        </div>
                        <span className="shrink-0">
                          <Badge tono="warning">
                            Faltan {numero.format(producto.faltante)}
                            {producto.unidad_medida
                              ? ` ${producto.unidad_medida}`
                              : ''}
                          </Badge>
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            className="field-label"
                            htmlFor={`prov-${producto.id}`}
                          >
                            Proveedor
                          </label>
                          <select
                            id={`prov-${producto.id}`}
                            className="field"
                            value={seleccion?.proveedorId || ''}
                            onChange={(e) =>
                              handleSelectProveedor(
                                producto.id,
                                e.target.value,
                                producto.faltante,
                              )
                            }
                          >
                            <option value="">Selecciona proveedor</option>
                            {opciones.map((proveedor) => {
                              const relacion = (
                                proveedor.producto_proveedores || []
                              ).find(
                                (item) => item.producto_id === producto.id,
                              )
                              return (
                                <option key={proveedor.id} value={proveedor.id}>
                                  {proveedor.nombre} ·{' '}
                                  {moneda.format(
                                    Number(relacion?.precio_unitario) || 0,
                                  )}
                                </option>
                              )
                            })}
                          </select>
                        </div>

                        <div>
                          <label
                            className="field-label"
                            htmlFor={`cant-${producto.id}`}
                          >
                            Cantidad a pedir
                          </label>
                          <input
                            id={`cant-${producto.id}`}
                            type="number"
                            min="1"
                            step="0.01"
                            className="field tabular-nums"
                            value={seleccion?.cantidad ?? producto.faltante}
                            onChange={(e) =>
                              handleCantidad(producto.id, Number(e.target.value))
                            }
                            disabled={!seleccion}
                          />
                        </div>
                      </div>

                      {seleccion && (
                        <p className="mt-3 border-t border-gonper-border pt-2 text-right text-[12px] text-gonper-muted">
                          Subtotal{' '}
                          <span className="text-[13px] font-semibold tabular-nums text-gonper-text">
                            {moneda.format(seleccion.precio * seleccion.cantidad)}
                          </span>
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>

              <div className="mt-5 hidden overflow-hidden rounded-[8px] border border-gonper-border bg-gonper-surface md:block">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-gonper-border bg-gonper-bg/60 text-[10.5px] font-medium uppercase tracking-[0.1em] text-gonper-muted">
                      <th className="px-5 py-3 font-medium">Producto</th>
                      <th className="px-5 py-3 text-center font-medium">
                        Faltante
                      </th>
                      <th className="px-5 py-3 font-medium">Proveedor y precio</th>
                      <th className="px-5 py-3 text-center font-medium">
                        Cantidad
                      </th>
                      <th className="px-5 py-3 text-right font-medium">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gonper-border">
                    {faltantesAMostrar.map((producto) => {
                      const seleccion = itemsSeleccionados[producto.id]
                      const opciones = proveedores.filter((proveedor) =>
                        (proveedor.producto_proveedores || []).some(
                          (relacion) => relacion.producto_id === producto.id,
                        ),
                      )

                      return (
                        <tr
                          key={producto.id}
                          className="transition-colors duration-[120ms] hover:bg-gonper-hover"
                        >
                          <td className="px-5 py-3">
                            <p className="text-[13.5px] font-medium">
                              {producto.nombre}
                            </p>
                            <p className="mt-0.5 font-mono text-[11px] text-gonper-muted">
                              {producto.sku}
                            </p>
                          </td>
                          <td className="px-5 py-3 text-center">
                            <Badge tono="warning">
                              {numero.format(producto.faltante)}
                              {producto.unidad_medida
                                ? ` ${producto.unidad_medida}`
                                : ''}
                            </Badge>
                          </td>
                          <td className="px-5 py-3">
                            <select
                              className="field h-10"
                              value={seleccion?.proveedorId || ''}
                              onChange={(e) =>
                                handleSelectProveedor(
                                  producto.id,
                                  e.target.value,
                                  producto.faltante,
                                )
                              }
                              aria-label={`Proveedor para ${producto.nombre}`}
                            >
                              <option value="">Selecciona proveedor</option>
                              {opciones.map((proveedor) => {
                                const relacion = (
                                  proveedor.producto_proveedores || []
                                ).find(
                                  (item) => item.producto_id === producto.id,
                                )
                                return (
                                  <option key={proveedor.id} value={proveedor.id}>
                                    {proveedor.nombre} ·{' '}
                                    {moneda.format(
                                      Number(relacion?.precio_unitario) || 0,
                                    )}
                                  </option>
                                )
                              })}
                            </select>
                          </td>
                          <td className="px-5 py-3 text-center">
                            <input
                              type="number"
                              min="1"
                              step="0.01"
                              className="field h-10 w-24 text-center tabular-nums"
                              value={seleccion?.cantidad ?? producto.faltante}
                              onChange={(e) =>
                                handleCantidad(
                                  producto.id,
                                  Number(e.target.value),
                                )
                              }
                              disabled={!seleccion}
                              aria-label={`Cantidad de ${producto.nombre}`}
                            />
                          </td>
                          <td className="px-5 py-3 text-right text-[13px] font-semibold tabular-nums">
                            {seleccion
                              ? moneda.format(
                                  seleccion.precio * seleccion.cantidad,
                                )
                              : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>

                {seleccionados > 0 && (
                  <div className="flex flex-col gap-3 border-t border-gonper-border bg-gonper-bg/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-[12.5px] text-gonper-muted">
                      <span className="font-semibold text-gonper-text">
                        {seleccionados}
                      </span>{' '}
                      {seleccionados === 1
                        ? 'producto seleccionado'
                        : 'productos seleccionados'}
                    </p>
                    <button
                      type="button"
                      onClick={handleGenerarTodas}
                      disabled={generandoProveedor !== null}
                      className="btn btn-primary"
                    >
                      {generandoProveedor === 'todos' ? 'Generando compras…' : 'Generar compras'}
                    </button>
                  </div>
                )}
              </div>

              {seleccionados > 0 && (
                <div className="mt-4 md:hidden">
                  <button
                    type="button"
                    onClick={handleGenerarTodas}
                    disabled={generandoProveedor !== null}
                    className="btn btn-primary w-full"
                  >
                    {generandoProveedor === 'todos' ? 'Generando compras…' : 'Generar compras'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'ordenes' && (
        <div key="ordenes" className="mt-4">
          {ordenesCompra.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={<ReceiptText className="h-6 w-6" strokeWidth={1.5} />}
                title="Sin órdenes de compra"
                description="Genera una orden de compra desde las sugerencias para empezar a reponer."
              />
            </div>
          ) : (
            // Carpetas por requisición (estilo carpetas de Android):
            // una carpeta por requisición con sus compras como
            // miniaturas dentro; al tocarla se abre el modal con
            // zoom. Las compras viejas y las generadas desde la
            // vista General van en la carpeta "Sin requisición"
            // porque la base de datos no guarda a qué requisición
            // pertenecían (requisition_id NULL).
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {gruposCompras.map((grupo) => {
                const clave = grupo.requisicion?.id ?? 'sin-requisicion'
                const resumen = resumenCarpetaCompras(grupo.ordenes)
                const titulo = grupo.requisicion
                  ? grupo.requisicion.folio
                  : 'Sin requisición'
                const subtitulo = grupo.requisicion
                  ? grupo.requisicion.clienteNombre
                  : 'Compras viejas o de la vista General'
                return (
                  <button
                    key={clave}
                    type="button"
                    onClick={() => setCarpetaAbiertaId(clave)}
                    aria-label={`Abrir carpeta ${titulo} · ${subtitulo}, ${grupo.ordenes.length} ${grupo.ordenes.length === 1 ? 'orden de compra' : 'órdenes de compra'}`}
                    className="card flex min-h-11 flex-col gap-2.5 p-3 text-left transition-[transform,box-shadow] duration-200 ease-out hover:shadow-raise active:scale-[0.97]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-[8px] bg-gonper-success-bg text-gonper-success"
                      >
                        <Folder className="h-5 w-5" strokeWidth={1.75} />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[13.5px] font-semibold tracking-[-0.01em]">
                          {titulo}
                        </span>
                        <span className="block truncate text-[11.5px] text-gonper-muted">
                          {subtitulo}
                        </span>
                      </span>
                    </span>

                    <span
                      aria-hidden="true"
                      className="grid grid-cols-2 gap-1.5"
                    >
                      {resumen.visibles.map((orden) => (
                        <span
                          key={orden.id}
                          className="min-w-0 rounded-[6px] bg-gonper-surface-muted px-2 py-1.5"
                        >
                          <span className="block truncate text-[11px] font-semibold leading-tight">
                            {orden.proveedores?.nombre || 'Proveedor'}
                          </span>
                          <span className="block truncate text-[10.5px] tabular-nums text-gonper-muted">
                            {orden.folio}
                          </span>
                        </span>
                      ))}
                      {resumen.restantes > 0 && (
                        <span className="grid min-h-[34px] place-items-center rounded-[6px] bg-gonper-surface-muted text-[12px] font-semibold text-gonper-primary">
                          +{resumen.restantes}
                        </span>
                      )}
                    </span>

                    <span className="mt-auto flex items-baseline justify-between gap-2 border-t border-gonper-border pt-2">
                      <span className="text-[11.5px] text-gonper-muted">
                        {grupo.ordenes.length}{' '}
                        {grupo.ordenes.length === 1 ? 'orden' : 'órdenes'}
                      </span>
                      <span className="text-[12.5px] font-semibold tabular-nums">
                        {moneda.format(resumen.totalEstimado)}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal de la carpeta: se abre con zoom al tocar una carpeta.
          Dentro van las compras de esa carpeta como cards completas
          (con su requisición, Recibir y el menú "..."). Se cierra
          con la X, tocando fuera o con Escape (diálogo nativo). */}
      <Modal
        open={carpetaAbierta !== null}
        onClose={cerrarCarpeta}
        variant="zoom"
        title={
          carpetaAbierta?.requisicion
            ? `${carpetaAbierta.requisicion.folio} · ${carpetaAbierta.requisicion.clienteNombre}`
            : 'Sin requisición'
        }
        description={
          carpetaAbierta
            ? `${carpetaAbierta.ordenes.length} ${
                carpetaAbierta.ordenes.length === 1
                  ? 'orden de compra'
                  : 'órdenes de compra'
              } · Total estimado ${moneda.format(
                resumenCarpetaCompras(carpetaAbierta.ordenes).totalEstimado,
              )}`
            : ''
        }
        footer={
          <>
            {carpetaAbierta?.requisicion && (
              <Link
                href={`/ordenes/${carpetaAbierta.requisicion.id}`}
                transitionTypes={['nav-forward']}
                className="btn btn-quiet flex-1 justify-center sm:flex-none"
              >
                Ver requisición
                <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
              </Link>
            )}
            <button
              type="button"
              onClick={cerrarCarpeta}
              className="btn btn-primary flex-1 sm:flex-none"
            >
              Cerrar
            </button>
          </>
        }
      >
        {carpetaAbierta && (
          <div className="space-y-3 px-5 py-5">
            {carpetaAbierta.requisicion === null && (
              <p className="text-[12.5px] text-gonper-muted">
                Compras viejas o generadas desde la vista General, sin
                requisición vinculada. La base de datos no guarda a qué
                requisición pertenecían.
              </p>
            )}
            {carpetaAbierta.ordenes.map((orden) => (
              <TarjetaOrdenCompra
                key={orden.id}
                orden={orden}
                esAdmin={esAdmin}
                resaltar={ordenesGeneradasIds.includes(orden.id)}
                onEliminar={(ordenElegida) => {
                  setErrorEliminar('')
                  setOrdenAEliminar(ordenElegida)
                }}
                onRecibir={abrirRecepcion}
              />
            ))}
          </div>
        )}
      </Modal>

      <Modal
        open={!!requisicionAComprar}
        onClose={() => {
          if (comprandoRequisicionId) return
          setRequisicionAComprar(null)
          setCompraDesmarcados(new Set())
          setErrorCompra('')
        }}
        title="Comprar faltante de esta requisición"
        description={
          requisicionAComprar
            ? `${requisicionAComprar.clienteNombre} · ${requisicionAComprar.folio} · ${fecha.format(new Date(requisicionAComprar.createdAt))}`
            : ''
        }
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                if (comprandoRequisicionId || compraExitosa) return
                setRequisicionAComprar(null)
                setCompraDesmarcados(new Set())
                setErrorCompra('')
              }}
              disabled={comprandoRequisicionId !== null || compraExitosa}
              className="btn btn-quiet flex-1 sm:flex-none"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={(e) => {
                fijarAnchoBoton(e)
                void confirmarCompraRequisicion()
              }}
              disabled={
                comprandoRequisicionId !== null ||
                compraExitosa ||
                !compraRequisicion ||
                compraGruposVisibles.length === 0
              }
              className={`btn btn-primary flex-1 sm:flex-none ${
                compraExitosa
                  ? 'btn-exito'
                  : comprandoRequisicionId
                    ? 'btn-cargando'
                    : ''
              }`}
            >
              {compraExitosa ? (
                <Check className="h-5 w-5" strokeWidth={2.5} />
              ) : comprandoRequisicionId ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
              ) : (
                <>
                  <ShoppingCart className="h-4 w-4" strokeWidth={1.75} />
                  Confirmar compra
                </>
              )}
            </button>
          </>
        }
      >
        {requisicionAComprar && compraRequisicion && (
          <div className="px-5 py-5">
            <p className="text-[12.5px] text-gonper-muted">
              Se genera una orden de compra por proveedor, solo con los
              artículos que tienen precio registrado.
            </p>

            {/* Comprar+recibir: activado por defecto porque en la
                operación el proveedor entrega al momento. Si se
                desactiva, la compra queda Pendiente para recibirla
                después desde la pestaña "Órdenes de compra". */}
            <label className="mt-4 flex min-h-11 cursor-pointer items-start gap-2.5 rounded-[6px] border border-gonper-border bg-gonper-bg/50 px-3 py-2.5">
              <input
                type="checkbox"
                className="peer sr-only"
                checked={recibirAlComprar}
                disabled={comprandoRequisicionId !== null}
                onChange={(e) => setRecibirAlComprar(e.target.checked)}
                aria-label="Ya recibí la mercancía, subir stock"
              />
              <span aria-hidden="true" className="check-box mt-0.5">
                <svg viewBox="0 0 20 20">
                  <path d="M4 10.5 8.5 15 16 6.5" />
                </svg>
              </span>
              <span className="text-[12.5px]">
                <span className="font-semibold">
                  Ya recibí la mercancía, subir stock
                </span>
                <span className="block text-gonper-muted">
                  Al confirmar, además de generar la compra se registra la
                  recepción y el stock sube de inmediato, para poder surtir
                  esta requisición.
                </span>
              </span>
            </label>

            {comprasPendientesRequisicion.length > 0 && (
              <div className="mt-4 rounded-[6px] border border-gonper-warning-border bg-gonper-warning-bg px-3 py-2 text-[12.5px] text-gonper-warning">
                <p className="font-semibold">
                  Ya hay{' '}
                  {comprasPendientesRequisicion.length === 1
                    ? 'una orden de compra pendiente'
                    : `${comprasPendientesRequisicion.length} órdenes de compra pendientes`}{' '}
                  para esta requisición:
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {comprasPendientesRequisicion.map((orden) => (
                    <li key={orden.id}>
                      {orden.folio} · {orden.proveedores?.nombre || 'Proveedor'} ·{' '}
                      {moneda.format(Number(orden.total_estimado))}
                    </li>
                  ))}
                </ul>
                <p className="mt-1">
                  Revisa antes de confirmar: si es la misma compra, se
                  bloqueará como duplicada.
                </p>
              </div>
            )}

            {compraRequisicion.grupos.length === 0 ? (
              <p className="mt-4 rounded-[6px] border border-gonper-warning-border bg-gonper-warning-bg px-3 py-2 text-[12.5px] text-gonper-warning">
                Ningún artículo tiene precio registrado: pídelos por
                WhatsApp. No se generó ninguna compra.
              </p>
            ) : (
              <>
                {/* Compra parcial: cuántos artículos van marcados y
                    marcar/quitar todo de un jalón. */}
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-[12.5px] text-gonper-muted">
                    {compraMarcados.size} de {compraTodosConPrecio.length}{' '}
                    {compraTodosConPrecio.length === 1
                      ? 'artículo'
                      : 'artículos'}{' '}
                    seleccionados
                  </p>
                  <button
                    type="button"
                    onClick={alternarTodaCompra}
                    disabled={comprandoRequisicionId !== null}
                    className="shrink-0 text-[12.5px] font-medium text-gonper-primary underline-offset-2 hover:underline disabled:opacity-50"
                  >
                    {compraTodosMarcados
                      ? 'Quitar todo'
                      : 'Seleccionar todo'}
                  </button>
                </div>
                <div className="mt-3 space-y-3">
                  {compraRequisicion.grupos.map((grupo) => {
                    // Subtotal solo de lo marcado de este proveedor.
                    const subtotalVisible = grupo.items
                      .filter((item) => compraMarcados.has(item.productoId))
                      .reduce((acc, item) => acc + item.subtotal, 0)
                    const grupoTodoMarcado = grupo.items.every((item) =>
                      compraMarcados.has(item.productoId),
                    )
                    return (
                      <div
                        key={grupo.proveedorId}
                        className="rounded-[6px] border border-gonper-border bg-gonper-bg/50 p-3"
                      >
                        <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
                          <input
                            type="checkbox"
                            className="peer sr-only"
                            checked={grupoTodoMarcado}
                            disabled={comprandoRequisicionId !== null}
                            onChange={() => alternarGrupoCompra(grupo)}
                            aria-label={`Comprar todo de ${grupo.proveedorNombre}`}
                          />
                          <span aria-hidden="true" className="check-box">
                            <svg viewBox="0 0 20 20">
                              <path d="M4 10.5 8.5 15 16 6.5" />
                            </svg>
                          </span>
                          <span className="text-[13px] font-semibold">
                            {grupo.proveedorNombre}
                          </span>
                        </label>
                        <ul className="mt-2 space-y-1.5">
                          {grupo.items.map((item) => {
                            const marcado = compraMarcados.has(item.productoId)
                            return (
                              <li
                                key={item.productoId}
                                className={`flex items-center gap-3 text-[12.5px] ${
                                  marcado ? '' : 'opacity-50'
                                }`}
                              >
                                <label className="flex shrink-0 cursor-pointer items-center">
                                  <input
                                    type="checkbox"
                                    className="peer sr-only"
                                    checked={marcado}
                                    disabled={
                                      comprandoRequisicionId !== null
                                    }
                                    onChange={() =>
                                      alternarItemCompra(item.productoId)
                                    }
                                    aria-label={`Comprar ${item.nombre}`}
                                  />
                                  <span
                                    aria-hidden="true"
                                    className="check-box"
                                  >
                                    <svg viewBox="0 0 20 20">
                                      <path d="M4 10.5 8.5 15 16 6.5" />
                                    </svg>
                                  </span>
                                </label>
                                <span className="min-w-0 flex-1 break-words">
                                  <span className="font-medium">
                                    {item.nombre}
                                  </span>{' '}
                                  <span className="text-gonper-muted">
                                    · {numero.format(item.cantidad)} ×{' '}
                                    {moneda.format(item.precioUnitario)}
                                  </span>
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums">
                                  {moneda.format(item.subtotal)}
                                </span>
                              </li>
                            )
                          })}
                        </ul>
                        <p className="mt-2 border-t border-gonper-border pt-2 text-right text-[12px] text-gonper-muted">
                          Subtotal{' '}
                          <span className="text-[13px] font-semibold tabular-nums text-gonper-text">
                            {moneda.format(subtotalVisible)}
                          </span>
                        </p>
                      </div>
                    )
                  })}
                </div>
                <p className="mt-4 text-right text-[13px] text-gonper-muted">
                  Total estimado{' '}
                  <span className="text-[15px] font-semibold tabular-nums text-gonper-text">
                    {moneda.format(compraTotalVisible)}
                  </span>
                </p>
              </>
            )}

            {compraRequisicion.sinPrecio.length > 0 && (
              <div className="mt-4 rounded-[6px] border border-gonper-warning-border bg-gonper-warning-bg px-3 py-2 text-[12.5px] text-gonper-warning">
                <p className="font-semibold">
                  Sin precio, no se compran: pedir por WhatsApp
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {compraRequisicion.sinPrecio.map((item) => (
                    <li key={item.productoId}>
                      {item.nombre} · faltan {numero.format(item.cantidad)}
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 flex justify-end">
                  <Link
                    href="/proveedores"
                    transitionTypes={['nav-section']}
                    className="btn btn-quiet text-[12.5px]"
                  >
                    Asignar precios en Proveedores
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
                  </Link>
                </div>
              </div>
            )}

            {errorCompra && (
              <p className="mt-3 rounded-[6px] border border-gonper-danger-border bg-gonper-danger-bg px-3 py-2 text-[12.5px] text-gonper-danger">
                {errorCompra}
              </p>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={!!ordenActiva}
        onClose={() => {
          if (isReceiving) return
          setOrdenActiva(null)
          setErrorRecepcion('')
        }}
        title="Recibir mercancía"
        description={`${ordenActiva?.folio || ''}${
          ordenActiva?.proveedores?.nombre
            ? ` · ${ordenActiva.proveedores.nombre}`
            : ''
        }`}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                if (isReceiving) return
                setOrdenActiva(null)
                setErrorRecepcion('')
              }}
              disabled={isReceiving}
              className="btn btn-quiet flex-1 sm:flex-none"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleRecibir}
              disabled={isReceiving}
              className="btn btn-primary flex-1 sm:flex-none"
            >
              <Truck className="h-4 w-4" strokeWidth={1.75} />
              {isReceiving ? 'Recibiendo…' : 'Confirmar recepción'}
            </button>
          </>
        }
      >
        {ordenActiva && (
          <div className="px-5 py-5">
            <p className="text-[12.5px] text-gonper-muted">
              Confirma las cantidades que llegaron para actualizar el inventario.
            </p>

            <div className="mt-4 space-y-2">
              {ordenActiva.orden_compra_items?.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-[6px] border border-gonper-border bg-gonper-bg/50 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {item.productos?.nombre}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-gonper-muted">
                      Solicitado {numero.format(Number(item.cantidad_solicitada))}{' '}
                      {item.productos?.unidad_medida || ''}
                    </p>
                  </div>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="field h-10 w-24 shrink-0 text-center font-semibold tabular-nums"
                    value={cantidadesRecibidas[item.id] ?? 0}
                    onChange={(e) =>
                      setCantidadesRecibidas({
                        ...cantidadesRecibidas,
                        [item.id]: Number(e.target.value),
                      })
                    }
                    aria-label={`Cantidad recibida de ${item.productos?.nombre}`}
                  />
                </div>
              ))}

              {(!ordenActiva.orden_compra_items ||
                ordenActiva.orden_compra_items.length === 0) && (
                <div className="rounded-[6px] border border-dashed border-gonper-border px-4 py-10 text-center">
                  <Package
                    className="mx-auto h-6 w-6 text-gonper-muted"
                    strokeWidth={1.5}
                  />
                  <p className="mt-2 text-[13px] font-medium">
                    Esta orden de compra no tiene artículos.
                  </p>
                </div>
              )}
            </div>

            {errorRecepcion && (
              <p className="mt-3 rounded-[6px] border border-gonper-danger-border bg-gonper-danger-bg px-3 py-2 text-[12.5px] text-gonper-danger">
                {errorRecepcion}
              </p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!ordenAEliminar}
        title="Eliminar orden de compra"
        description="Esta acción no se puede deshacer."
        pending={isDeleting}
        error={errorEliminar}
        onConfirm={handleEliminarOrdenCompra}
        onClose={() => {
          if (isDeleting) return
          setOrdenAEliminar(null)
          setErrorEliminar('')
        }}
      >
        {ordenAEliminar && (
          <>
            ¿Eliminar la orden de compra{' '}
            <strong className="font-semibold">{ordenAEliminar.folio}</strong>{' '}
            de{' '}
            <strong className="font-semibold">
              {ordenAEliminar.proveedores?.nombre || 'Proveedor'}
            </strong>
            ? Sus artículos se eliminan con ella. Esta acción no se puede
            deshacer.
          </>
        )}
      </ConfirmDialog>
    </div>
  )
}
