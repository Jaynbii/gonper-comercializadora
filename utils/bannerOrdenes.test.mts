import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { nombreCliente } from './nombreCliente.ts'

// Banner «Archivo subido» (Alex, 2026-12-03, digest 3304562688): al
// subir una foto, la lista cargaba con ?nueva=<id> y el servidor
// tronaba con «Attempted to call nombreCliente() from the server but
// nombreCliente is on the client». La página del servidor importaba
// nombreCliente de ListaRequisiciones.tsx, que es 'use client', y la
// llamaba al renderizar el aviso. Ahora el nombre se resuelve con la
// función pura de utils/nombreCliente.ts, que usan el servidor y el
// cliente sin duplicarla.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('banner: la página no importa nombreCliente de un componente de cliente', () => {
  const src = fuente('../app/(dashboard)/ordenes/page.tsx')
  assert.ok(
    !src.includes('nombreCliente,'),
    'page.tsx sigue importando nombreCliente de ListaRequisiciones (cliente)',
  )
  assert.ok(
    src.includes("from '@/utils/nombreCliente'"),
    'page.tsx no usa la función pura de utils',
  )
})

test('banner: la página sigue mostrando el aviso de archivo subido', () => {
  const src = fuente('../app/(dashboard)/ordenes/page.tsx')
  assert.ok(src.includes('Archivo subido:'))
  assert.ok(src.includes('nuevaOrden.pdf_path'))
})

test('nombreCliente: objeto con nombre', () => {
  assert.equal(nombreCliente({ nombre: 'Mercado Cuauhtémoc' }), 'Mercado Cuauhtémoc')
})

test('nombreCliente: arreglo toma el primero', () => {
  assert.equal(
    nombreCliente([{ nombre: 'Aseo Urbano' }, { nombre: 'Otro' }]),
    'Aseo Urbano',
  )
})

test('nombreCliente: sin cliente o arreglo vacío', () => {
  assert.equal(nombreCliente(null), 'Cliente desconocido')
  assert.equal(nombreCliente([]), 'Cliente desconocido')
})
