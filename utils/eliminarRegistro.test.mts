import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { SupabaseClient } from '@supabase/supabase-js'
import { eliminarRegistro } from './eliminarRegistro.ts'

function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

// Borrar un registro con mensaje amigable cuando tiene dependencias
// (Fase 2, 2026-12-04): `eliminarCliente`, `eliminarProducto`,
// `eliminarProveedor` y `quitarProductoAProveedor` compartían la
// misma forma (1.00 / 0.84 en el dryer). El helper solo borra y
// mapea el error; el flujo completo (borrar + revalidar) vive en
// `eliminarYRevalidar` (app/(dashboard)/accionesComunes.ts) y cada
// action es una línea con sus datos (tabla, mensaje, ruta).
type ErrorFalso = { code?: string; message: string } | null

function clienteFalso(error: ErrorFalso) {
  return {
    from: () => ({
      delete: () => ({
        eq: async () => ({ error }),
      }),
    }),
  } as unknown as SupabaseClient
}

test('eliminarRegistro: éxito sin error', async () => {
  assert.deepEqual(
    await eliminarRegistro(clienteFalso(null), { tabla: 'clientes', id: '1' }),
    { success: true },
  )
})

test('eliminarRegistro: 23503 usa el mensaje de dependencias', async () => {
  assert.deepEqual(
    await eliminarRegistro(clienteFalso({ code: '23503', message: 'violación FK' }), {
      tabla: 'clientes',
      id: '1',
      mensajeSiTieneDependencias: 'No se puede eliminar porque tiene requisiciones asociadas.',
    }),
    { success: false, error: 'No se puede eliminar porque tiene requisiciones asociadas.' },
  )
})

test('eliminarRegistro: otro error devuelve el mensaje real', async () => {
  assert.deepEqual(
    await eliminarRegistro(clienteFalso({ code: '42501', message: 'sin permiso' }), {
      tabla: 'clientes',
      id: '1',
      mensajeSiTieneDependencias: 'No se puede eliminar porque tiene requisiciones asociadas.',
    }),
    { success: false, error: 'sin permiso' },
  )
})

test('eliminarRegistro: sin mensaje, todo error devuelve el mensaje real', async () => {
  assert.deepEqual(
    await eliminarRegistro(clienteFalso({ code: '23503', message: 'violación FK' }), {
      tabla: 'producto_proveedores',
      id: '9',
    }),
    { success: false, error: 'violación FK' },
  )
})

test('eliminarRegistro: flag cualquierErrorEsDependencia (Proveedores)', async () => {
  assert.deepEqual(
    await eliminarRegistro(clienteFalso({ code: '42501', message: 'sin permiso' }), {
      tabla: 'proveedores',
      id: '1',
      mensajeSiTieneDependencias: 'No se puede eliminar el proveedor porque tiene historial.',
      cualquierErrorEsDependencia: true,
    }),
    { success: false, error: 'No se puede eliminar el proveedor porque tiene historial.' },
  )
})

test('eliminarRegistro: las 4 actions usan el flujo compartido', () => {
  // Fase 2: el flujo (borrar + revalidar) vive una sola vez en
  // `eliminarYRevalidar`; cada action solo aporta sus datos.
  for (const ruta of [
    '../app/(dashboard)/clientes/actions.ts',
    '../app/(dashboard)/inventario/actions.ts',
    '../app/(dashboard)/proveedores/actions.ts',
  ]) {
    assert.ok(
      fuente(ruta).includes('eliminarYRevalidar('),
      `${ruta} no usa el flujo compartido`,
    )
    assert.ok(
      !fuente(ruta).includes('eliminarRegistro('),
      `${ruta} conserva su borrado local`,
    )
  }
  assert.ok(
    fuente('../app/(dashboard)/accionesComunes.ts').includes('eliminarRegistro('),
    'accionesComunes no usa eliminarRegistro',
  )
})
