// Fase 1 de la limpieza (Alex, 2026-12-04): el `normalizar` para
// buscar sin acentos ni mayúsculas estaba triplicado idéntico (1,00)
// en ClientesClient, ProveedoresClient y utils/inventario.ts,
// cuando YA existía el mismo helper compartido, `normalizarTexto`.
// Los tres sitios usan el compartido; el local no existe más.
// `normalizarTexto` hace lo mismo que el triple más un `.trim()` al
// final, y en los tres sitios la aguja ya viene recortada y la
// comparación es por `.includes()`, así que recortar la paja no
// cambia ningún resultado.
// Re-revisión Fase 1 (2026-12-04, Regla 10): el compartido vive en
// su propio módulo, `utils/normalizarTexto.ts`, y no dentro de
// `filtroCotejo.ts` (módulo del cotejo): es un utilitario genérico
// que usan cuatro dominios y ningún dominio importa de otro solo
// por un helper de texto.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const clientes = readFileSync(
  'app/(dashboard)/clientes/ClientesClient.tsx',
  'utf8',
)
const proveedores = readFileSync(
  'app/(dashboard)/proveedores/ProveedoresClient.tsx',
  'utf8',
)
const inventario = readFileSync('utils/inventario.ts', 'utf8')

test('ClientesClient usa normalizarTexto compartido, sin normalizar local', () => {
  assert.equal(clientes.includes('const normalizar ='), false)
  assert.ok(clientes.includes("import { normalizarTexto } from '@/utils/normalizarTexto'"))
  assert.ok(clientes.includes('normalizarTexto(busqueda.trim())'))
  assert.ok(clientes.includes('normalizarTexto(cliente.nombre)'))
})

test('ProveedoresClient usa normalizarTexto compartido, sin normalizar local', () => {
  assert.equal(proveedores.includes('const normalizar ='), false)
  assert.ok(proveedores.includes("import { normalizarTexto } from '@/utils/normalizarTexto'"))
  assert.ok(proveedores.includes('normalizarTexto(busqueda.trim())'))
  assert.ok(proveedores.includes('normalizarTexto(proveedor.nombre)'))
})

test('utils/inventario.ts usa normalizarTexto compartido, sin normalizar local', () => {
  assert.equal(inventario.includes('const normalizar ='), false)
  assert.ok(inventario.includes("import { normalizarTexto } from './normalizarTexto.ts'"))
  assert.ok(inventario.includes("normalizarTexto((filtros.termino ?? '').trim())"))
  assert.ok(inventario.includes('normalizarTexto(producto.nombre)'))
})

test('ningún archivo importa normalizarTexto desde filtroCotejo', () => {
  const filtroCotejo = readFileSync('utils/filtroCotejo.ts', 'utf8')
  const filtroRequisiciones = readFileSync(
    'utils/filtroRequisiciones.ts',
    'utf8',
  )
  const lista = readFileSync(
    'app/(dashboard)/ordenes/ListaRequisiciones.tsx',
    'utf8',
  )
  const editar = readFileSync(
    'app/(dashboard)/ordenes/[id]/EditarArticulosModal.tsx',
    'utf8',
  )
  assert.equal(
    filtroCotejo.includes("import { normalizarTexto } from './filtroCotejo.ts'"),
    false,
  )
  assert.equal(
    filtroRequisiciones.includes(
      "import { normalizarTexto } from './filtroCotejo.ts'",
    ),
    false,
  )
  assert.equal(
    inventario.includes("import { normalizarTexto } from './filtroCotejo.ts'"),
    false,
  )
  assert.equal(
    clientes.includes("import { normalizarTexto } from '@/utils/filtroCotejo'"),
    false,
  )
  assert.equal(
    proveedores.includes(
      "import { normalizarTexto } from '@/utils/filtroCotejo'",
    ),
    false,
  )
  assert.equal(
    lista.includes("import { normalizarTexto } from '@/utils/filtroCotejo'"),
    false,
  )
  assert.equal(
    editar.includes("import { normalizarTexto } from '@/utils/filtroCotejo'"),
    false,
  )
})
