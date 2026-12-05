// Fase 1 de la limpieza (Alex, 2026-12-04): el `normalizar` para
// buscar sin acentos ni mayúsculas estaba triplicado idéntico (1,00)
// en ClientesClient, ProveedoresClient y utils/inventario.ts,
// cuando YA existía el mismo helper compartido, `normalizarTexto`,
// en utils/filtroCotejo.ts (usado por ListaRequisiciones,
// EditarArticulosModal y filtroRequisiciones, y con test propio).
// Los tres sitios usan el compartido; el local no existe más.
// `normalizarTexto` hace lo mismo que el triple más un `.trim()` al
// final, y en los tres sitios la aguja ya viene recortada y la
// comparación es por `.includes()`, así que recortar la paja no
// cambia ningún resultado.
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
  assert.ok(clientes.includes("import { normalizarTexto } from '@/utils/filtroCotejo'"))
  assert.ok(clientes.includes('normalizarTexto(busqueda.trim())'))
  assert.ok(clientes.includes('normalizarTexto(cliente.nombre)'))
})

test('ProveedoresClient usa normalizarTexto compartido, sin normalizar local', () => {
  assert.equal(proveedores.includes('const normalizar ='), false)
  assert.ok(proveedores.includes("import { normalizarTexto } from '@/utils/filtroCotejo'"))
  assert.ok(proveedores.includes('normalizarTexto(busqueda.trim())'))
  assert.ok(proveedores.includes('normalizarTexto(proveedor.nombre)'))
})

test('utils/inventario.ts usa normalizarTexto compartido, sin normalizar local', () => {
  assert.equal(inventario.includes('const normalizar ='), false)
  assert.ok(inventario.includes("import { normalizarTexto } from './filtroCotejo.ts'"))
  assert.ok(inventario.includes("normalizarTexto((filtros.termino ?? '').trim())"))
  assert.ok(inventario.includes('normalizarTexto(producto.nombre)'))
})
