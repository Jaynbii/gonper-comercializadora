// Mensaje de error al cargar una lista (Fase 2, 2026-12-04): las
// páginas de Clientes e Inventario repetían el mismo div rojo
// (0.85 en el dryer). El mensaje llega por prop; el estilo queda
// en un solo sitio.
export default function ErrorCarga({ mensaje }: { mensaje: string }) {
  return <div className="p-8 text-red-500">{mensaje}</div>
}
