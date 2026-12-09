'use client'

import { useState } from 'react'
import { ArrowUpRight, Download, Loader2 } from 'lucide-react'
import Modal from '@/components/ui/Modal'
import { obtenerProyeccionFresca } from './accionesComunes'
import {
  armarFilasProyeccionDemanda,
  generarPdfProyeccionDemanda,
  nombreArchivoPdf,
  normalizarNombreArchivoPdf,
} from '@/utils/faltantesPdf'
import type { FilaProyeccion } from '@/utils/proyeccionDemanda'

export default function FaltantesStat({
  data,
  ordenesActivas,
}: {
  data: FilaProyeccion[]
  ordenesActivas: number
}) {
  const [abierto, setAbierto] = useState(false)
  // Las filas que muestra el modal: empiezan con los props del
  // dashboard y se refrescan al abrirse (ver actualizarProyeccion).
  const [filas, setFilas] = useState<FilaProyeccion[]>(data)
  const [activas, setActivas] = useState(ordenesActivas)
  const [actualizando, setActualizando] = useState(false)
  const [exportandoPdf, setExportandoPdf] = useState(false)
  const [errorPdf, setErrorPdf] = useState('')
  const [nombreArchivo, setNombreArchivo] = useState(() =>
    nombreArchivoPdf('proyeccion-demanda-gonper', new Date()),
  )

  const conFaltante = filas.filter((producto) => producto.faltante > 0)

  // Datos frescos del servidor: los props del dashboard se congelan
  // al cargar la página, así que el modal (y el PDF) no pueden usar
  // solo esos datos. Si una requisición se editó después de cargar
  // el inicio, sin este refresco el PDF sale con números viejos
  // aunque la edición sí se guardó (Alex, 2026-12-09). Devuelve
  // null si no se pudo actualizar, para que quien llama decida.
  const actualizarProyeccion = async (): Promise<{
    proyeccion: FilaProyeccion[]
    ordenesActivas: number
  } | null> => {
    try {
      const fresca = await obtenerProyeccionFresca()
      setFilas(fresca.proyeccion)
      setActivas(fresca.ordenesActivas)
      return fresca
    } catch {
      return null
    }
  }

  const abrirModal = async () => {
    setAbierto(true)
    setErrorPdf('')
    setActualizando(true)
    const fresca = await actualizarProyeccion()
    setActualizando(false)
    if (fresca === null) {
      // Sin red no hay datos frescos: se muestra lo de la carga
      // inicial y se avisa, para no hacer pasar lo viejo por actual.
      setErrorPdf(
        'No se pudo actualizar la proyección. Se muestran los datos de la última carga.',
      )
    }
  }

  // Exportar la proyección a PDF: la misma lista del modal (solo
  // productos con faltante), sin proveedor ni precio porque el
  // dashboard no tiene esos datos. La librería se importa dentro del
  // clic para no cargarla al abrir el dashboard. Antes de generar
  // se vuelve a pedir la proyección fresca: entre abrir el modal y
  // el clic pudo editarse otra requisición. Si ese refresco falla,
  // se exporta lo que ya muestra el modal (actualizado al abrirse).
  const exportarProyeccionPdf = async () => {
    if (exportandoPdf || actualizando || conFaltante.length === 0) return
    setErrorPdf('')
    setExportandoPdf(true)
    try {
      const fresca = await actualizarProyeccion()
      await generarPdfProyeccionDemanda({
        filas: armarFilasProyeccionDemanda(fresca?.proyeccion ?? filas),
        ordenesActivas: fresca?.ordenesActivas ?? activas,
        fecha: new Date(),
        nombreArchivo: normalizarNombreArchivoPdf(
          nombreArchivo,
          nombreArchivoPdf('proyeccion-demanda-gonper', new Date()),
        ),
      })
    } catch {
      // El fallo es local (generar el PDF) y se muestra al usuario;
      // no se relanza para no romper la vista ni se registra, porque
      // no hay nada del servidor que diagnosticar.
      setErrorPdf('No se pudo generar el PDF. Vuelve a intentarlo.')
    } finally {
      setExportandoPdf(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={abrirModal}
        className="group w-full bg-gonper-surface px-4 py-4 text-left transition-colors duration-[120ms] hover:bg-gonper-hover sm:px-5 lg:px-6 lg:py-5"
      >
        <div className="flex items-start justify-between gap-2">
          <p className="min-h-[2.7em] break-words text-[10px] font-medium uppercase leading-[1.35] tracking-[0.1em] text-gonper-muted sm:text-[10.5px] lg:text-[11px] lg:tracking-[0.13em]">
            Faltantes
          </p>
          <ArrowUpRight
            className="mt-0.5 hidden h-3.5 w-3.5 shrink-0 text-gonper-muted opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100 lg:block"
            strokeWidth={1.75}
          />
        </div>
        <p className="mt-2 text-[26px] font-semibold leading-none tracking-[-0.03em] text-gonper-warning lg:mt-2.5 lg:text-[34px]">
          {conFaltante.length}
        </p>
        <p className="mt-2 text-[10.5px] font-medium leading-tight text-gonper-primary sm:hidden">
          Ver detalle
        </p>
        <p className="mt-2 hidden text-[11.5px] leading-tight text-gonper-muted sm:block lg:text-[12.5px]">
          {conFaltante.length > 0 ? 'Según requisiciones activas' : 'Inventario suficiente'}
        </p>
      </button>

      <Modal
        open={abierto}
        onClose={() => setAbierto(false)}
        title="Proyección de demanda"
        description={`${conFaltante.length} ${
          conFaltante.length === 1 ? 'producto' : 'productos'
        } · ${activas} ${
          activas === 1 ? 'requisición activa' : 'requisiciones activas'
        }`}
        footer={
          <>
            {errorPdf && (
              <p className="mr-auto text-[12px] font-medium text-gonper-danger">
                {errorPdf}
              </p>
            )}
            {conFaltante.length > 0 && (
              <div className="flex w-full flex-col gap-1.5">
                <label
                  htmlFor="nombre-pdf-proyeccion"
                  className="field-label"
                >
                  Nombre del archivo
                </label>
                <input
                  id="nombre-pdf-proyeccion"
                  type="text"
                  className="field"
                  value={nombreArchivo}
                  onChange={(event) => setNombreArchivo(event.target.value)}
                />
              </div>
            )}
            {conFaltante.length > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={exportarProyeccionPdf}
                disabled={exportandoPdf || actualizando}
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
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setAbierto(false)}
            >
              Cerrar
            </button>
          </>
        }
      >
        {filas.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-[13.5px] font-medium">Sin demanda pendiente</p>
            <p className="mt-1 text-[12.5px] text-gonper-muted">
              No hay requisiciones activas que requieran inventario.
            </p>
          </div>
        ) : (
          <>
            {actualizando && (
              <p className="border-b border-gonper-border px-5 py-2 text-[12px] text-gonper-muted">
                Actualizando proyección…
              </p>
            )}
            <div className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1fr)_5rem_5rem_5.5rem] gap-2 border-b border-gonper-border bg-gonper-surface px-5 py-2.5 text-[10.5px] font-medium uppercase tracking-[0.1em] text-gonper-muted sm:grid">
              <span>Producto</span>
              <span className="text-center">Requerido</span>
              <span className="text-center">En stock</span>
              <span className="text-center">Faltante</span>
            </div>

            <div className="divide-y divide-gonper-border">
              {filas.map((producto) => (
                <div
                  key={producto.id}
                  className="grid grid-cols-1 gap-2 px-5 py-3 transition-colors duration-[120ms] hover:bg-gonper-hover sm:grid-cols-[minmax(0,1fr)_5rem_5rem_5.5rem] sm:items-center sm:gap-2 sm:py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {producto.nombre}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-gonper-muted">
                      {producto.sku}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 sm:hidden">
                    <span className="text-[11.5px] text-gonper-muted">
                      Requerido{' '}
                      <span className="ml-1 text-[12.5px] font-medium text-gonper-text">
                        {producto.requerido}
                      </span>
                    </span>
                    <span className="text-[11.5px] text-gonper-muted">
                      Stock{' '}
                      <span className="ml-1 text-[12.5px] font-medium text-gonper-text">
                        {producto.stock}
                      </span>
                    </span>
                    <span className="text-[11.5px] text-gonper-muted">
                      Falta{' '}
                      <span
                        className={`ml-1 text-[12.5px] font-semibold ${
                          producto.faltante > 0
                            ? 'text-gonper-warning'
                            : 'text-gonper-muted'
                        }`}
                      >
                        {producto.faltante > 0 ? producto.faltante : '—'}
                      </span>
                    </span>
                  </div>

                  <div className="hidden text-center sm:block">
                    <span className="text-[13px]">{producto.requerido}</span>
                  </div>

                  <div className="hidden text-center sm:block">
                    <span className="text-[13px] text-gonper-muted">
                      {producto.stock}
                    </span>
                  </div>

                  <div className="hidden text-center sm:block">
                    <span
                      className={`text-[13px] font-semibold ${
                        producto.faltante > 0
                          ? 'text-gonper-warning'
                          : 'text-gonper-muted'
                      }`}
                    >
                      {producto.faltante > 0 ? producto.faltante : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Modal>
    </>
  )
}
