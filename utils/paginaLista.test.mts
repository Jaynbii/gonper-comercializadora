import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('PaginaLista: el esqueleto de página de lista vive en un solo sitio', () => {
  // Fase 2, 2026-12-04: Clientes e Inventario repetían el mismo
  // esqueleto (0.85 en el dryer): crear cliente, consultar, error
  // → ErrorCarga, éxito → cliente dentro de TransicionPagina. La
  // simulación con el dryer confirmó que con el shell el par cae
  // por debajo del umbral (cada página solo aporta su consulta y
  // su render). El error de la segunda consulta de Inventario
  // (categorías) se ignora, como hoy.
  const shell = fuente('../components/ui/PaginaLista.tsx')
  assert.ok(shell.includes('createClient'), 'PaginaLista no crea el cliente')
  assert.ok(shell.includes('<ErrorCarga'), 'PaginaLista no usa ErrorCarga')
  assert.ok(shell.includes('<TransicionPagina>'), 'PaginaLista no usa TransicionPagina')
  for (const [ruta, tabla] of [
    ['../app/(dashboard)/clientes/page.tsx', "from('clientes')"],
    ['../app/(dashboard)/inventario/page.tsx', "from('productos')"],
  ] as const) {
    const pagina = fuente(ruta)
    assert.ok(pagina.includes('<PaginaLista'), `${ruta} no usa PaginaLista`)
    assert.ok(!pagina.includes('createClient'), `${ruta} conserva su createClient`)
    assert.ok(!pagina.includes('TransicionPagina'), `${ruta} conserva su TransicionPagina`)
    assert.ok(!pagina.includes('<ErrorCarga'), `${ruta} conserva su ErrorCarga`)
    assert.ok(pagina.includes(tabla), `${ruta} perdió su consulta`)
  }
})
