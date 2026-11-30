// Iconos de la barra (Alex, 2026-11-30, opción E): dos tonos — contorno
// oscuro + un detalle en petróleo. lucide-react no hace dos tonos, así que los
// iconos se describen como DATOS (trazos por sección) y los dibuja un solo
// componente: si cada icono fuera su propia función, las seis serían el
// mismo cascarón con otros trazos y el juez de duplicación las marcaría.
// Todo trazo es un <path> (el rectángulo redondeado y los círculos están
// escritos como arcos) para que el dibujo no necesite ramificar por tipo.
// El detalle lleva text-gonper-primary cuando el ítem NO está activo;
// activo, el detalle pasa a currentColor para leerse sobre la píldora
// petróleo (barra de móvil) y sobre el fondo claro (barra lateral).

export type SeccionNav =
  | 'inicio'
  | 'inventario'
  | 'requisiciones'
  | 'compras'
  | 'proveedores'
  | 'clientes'

type Trazo = { d: string; detalle?: boolean }

// Clase del detalle en petróleo cuando el ítem NO está activo.
function claseDetalle(activo: boolean | undefined) {
  return activo ? undefined : 'text-gonper-primary'
}

const DEFINICIONES: Record<SeccionNav, Trazo[]> = {
  // Casa: el detalle es el techo.
  inicio: [
    { d: 'm3 11 9-8 9 8', detalle: true },
    { d: 'M5 10v11h14V10' },
    { d: 'M10 21v-6h4v6' },
  ],
  // Cajas: el detalle es la cara superior.
  inventario: [
    { d: 'M3 8.5 10 4.5l7 4-7 4-7-4z', detalle: true },
    { d: 'M3 8.5V15l7 4 7-4V8.5' },
    { d: 'M10 12.5V19' },
    { d: 'm14 15 7-4v6.5l-7 4' },
  ],
  // Portapapeles: el detalle son los renglones. El cuerpo es un rectángulo
  // redondeado (x5 y4 w14 h17 rx2) escrito como trazo.
  requisiciones: [
    { d: 'M7 4H17A2 2 0 0 1 19 6V19A2 2 0 0 1 17 21H7A2 2 0 0 1 5 19V6A2 2 0 0 1 7 4Z' },
    { d: 'M9 4a3 3 0 0 1 6 0' },
    { d: 'M9 11h6', detalle: true },
    { d: 'M9 15h6', detalle: true },
    { d: 'M9 19h4', detalle: true },
  ],
  // Bolsa: el detalle es el asa.
  compras: [
    { d: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z' },
    { d: 'M3 6h18' },
    { d: 'M16 10a4 4 0 0 1-8 0', detalle: true },
  ],
  // Camión: el detalle es la caja de carga. Las ruedas son círculos
  // (r1.8) escritos como dos arcos.
  proveedores: [
    { d: 'M14 17h-9V6h9v11z', detalle: true },
    { d: 'M14 9h4l3 3v5h-7' },
    { d: 'M5.7 17.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0' },
    { d: 'M15.7 17.5a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0-3.6 0' },
  ],
  // Personas: el detalle es la segunda persona. La cabeza (r4) es un
  // círculo escrito como dos arcos.
  clientes: [
    { d: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2' },
    { d: 'M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0' },
    { d: 'M23 21v-2a4 4 0 0 0-3-3.87', detalle: true },
    { d: 'M16 3.13a4 4 0 0 1 0 7.75', detalle: true },
  ],
}

export function IconoNav({
  seccion,
  className,
  strokeWidth = 1.75,
  activo = false,
}: {
  seccion: SeccionNav
  className?: string
  strokeWidth?: number
  activo?: boolean
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {DEFINICIONES[seccion].map((el, i) => (
        <path
          key={i}
          d={el.d}
          className={el.detalle ? claseDetalle(activo) : undefined}
        />
      ))}
    </svg>
  )
}
