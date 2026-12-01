import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Instalación PWA (Alex, 2026-11-30): «No me deja instalar la app
// desde el navegador». Causa: el manifiesto (/manifest.webmanifest)
// caía en el middleware de sesión y respondía 307 a /login, así que
// Chrome nunca lo leía; y no había service worker, que Chrome exige
// para ofrecer «Instalar app». El arreglo es triple: el middleware
// deja pasar el manifiesto y el service worker sin sesión, existe
// public/sw.js con fetch, y el layout lo registra al cargar.
function leer(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('pwa: el middleware deja pasar el manifiesto y el service worker sin sesion', () => {
  const middleware = leer('../middleware.ts')
  assert.ok(
    middleware.includes('manifest.webmanifest'),
    'el middleware debe excluir el manifiesto del redirect a /login',
  )
  assert.ok(
    middleware.includes('sw.js'),
    'el middleware debe excluir el service worker del redirect a /login',
  )
})

test('pwa: el service worker existe y tiene fetch (Chrome lo exige para instalar)', () => {
  const sw = leer('../public/sw.js')
  assert.ok(
    sw.includes("addEventListener('fetch'"),
    'el service worker debe escuchar fetch',
  )
  assert.ok(
    sw.includes('fetch(event.request)'),
    'el service worker no debe cachear: todo va a la red',
  )
})

test('pwa: el layout registra el service worker al cargar la app', () => {
  const registro = leer('../components/ui/RegistrarSW.tsx')
  assert.ok(registro.includes('serviceWorker'), 'debe usar serviceWorker')
  assert.ok(registro.includes("'/sw.js'"), 'debe registrar /sw.js')
  assert.ok(
    leer('../app/layout.tsx').includes('RegistrarSW'),
    'el layout debe montar el registro',
  )
})
