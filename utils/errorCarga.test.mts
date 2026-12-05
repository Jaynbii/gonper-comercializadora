import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('ErrorCarga: un solo componente para el error de carga', () => {
  // Fase 2, 2026-12-04: Clientes e Inventario repetían el mismo div
  // rojo (0.85 en el dryer). El mensaje llega por prop; el estilo
  // queda en un solo sitio. Las páginas ya no lo usan directo: lo
  // usa PaginaLista, y cada página le pasa su mensaje.
  const src = fuente('../components/ui/ErrorCarga.tsx')
  assert.ok(src.includes('{ mensaje }'), 'ErrorCarga no recibe el mensaje por prop')
  assert.ok(src.includes('p-8 text-red-500'), 'ErrorCarga no conserva el estilo')
  assert.ok(
    fuente('../components/ui/PaginaLista.tsx').includes('<ErrorCarga mensaje={mensajeError}'),
    'PaginaLista no usa ErrorCarga',
  )
  for (const [ruta, mensaje] of [
    ['../app/(dashboard)/clientes/page.tsx', 'Error al cargar clientes'],
    ['../app/(dashboard)/inventario/page.tsx', 'Error al cargar el inventario'],
  ] as const) {
    const pagina = fuente(ruta)
    assert.ok(pagina.includes(`mensajeError="${mensaje}"`), `${ruta} no pasa su mensaje`)
    assert.ok(!pagina.includes('p-8 text-red-500'), `${ruta} conserva su div de error`)
  }
})
