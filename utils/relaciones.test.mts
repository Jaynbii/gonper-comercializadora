import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { primeroRelacion, type Relacion } from './relaciones.ts'

function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('primeroRelacion: objeto pasa tal cual, arreglo toma el primero', () => {
  const relacion: Relacion<{ nombre: string }> = { nombre: 'Municipio' }
  assert.equal(primeroRelacion(relacion), relacion)
  assert.equal(primeroRelacion([relacion, { nombre: 'Otro' }]), relacion)
})

test('primeroRelacion: arreglo vacío o null dan null', () => {
  assert.equal(primeroRelacion([]), null)
  assert.equal(primeroRelacion(null), null)
})

test('primeroRelacion: es el único sitio del unwrap de relaciones', () => {
  // Fase 2, 2026-12-04 (Regla 8): el `Array.isArray(x) ? x[0] ?? null
  // : x` estaba copiado en Compras (3 sitios + un nombreCliente
  // local) y Proveedores, y el tipo `Relacion<T>` estaba duplicado
  // en las dos páginas. El unwrap vive aquí una sola vez.
  for (const ruta of [
    '../app/(dashboard)/compras/page.tsx',
    '../app/(dashboard)/proveedores/page.tsx',
  ]) {
    const src = fuente(ruta)
    assert.ok(src.includes("from '@/utils/relaciones'"), `${ruta} no importa relaciones`)
    assert.ok(!src.includes('type Relacion<T>'), `${ruta} conserva su Relacion<T> local`)
    assert.ok(src.includes('primeroRelacion('), `${ruta} no usa primeroRelacion`)
  }
  // Compras ya no tiene su nombreCliente local: usa el compartido.
  assert.ok(
    fuente('../app/(dashboard)/compras/page.tsx').includes("from '@/utils/nombreCliente'"),
    'compras/page.tsx no usa el nombreCliente compartido',
  )
  assert.ok(
    !fuente('../app/(dashboard)/compras/page.tsx').includes('const nombreCliente ='),
    'compras/page.tsx conserva su nombreCliente local',
  )
  // nombreCliente también usa primeroRelacion por dentro.
  assert.ok(
    fuente('./nombreCliente.ts').includes('primeroRelacion('),
    'nombreCliente no usa primeroRelacion',
  )
  // ProveedoresClient renombró su tipo local para no chocar con
  // Relacion<T>: ese `Relacion` era la fila ya normalizada, otro
  // concepto (una fila con su producto y su precio).
  assert.ok(
    !fuente('../app/(dashboard)/proveedores/ProveedoresClient.tsx').includes('type Relacion = {'),
    'ProveedoresClient conserva su type Relacion',
  )
})
