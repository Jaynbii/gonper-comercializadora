// Blindaje del middleware contra caídas de Supabase Auth (Alex,
// 2026-12-17): producción dio 504 MIDDLEWARE_INVOCATION_TIMEOUT porque
// el middleware esperaba a Auth sin límite en cada petición. La espera
// tiene límite (~3 s), el login no depende de Auth para cargar y, si
// Auth no responde en una ruta protegida, se cierra el paso (fail
// closed) mandando al login con aviso de reintentar.
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  LIMITE_ESPERA_AUTH_MS,
  MENSAJE_AUTH_SIN_RESPUESTA,
  authFallo,
  decidirDestino,
  esRutaPublica,
  esperarConLimite,
} from './blindajeAuth.ts'

test('el límite de espera de Auth es de unos 3 segundos', () => {
  assert.equal(LIMITE_ESPERA_AUTH_MS, 3000)
})

test('login y auth son rutas públicas que no esperan a Supabase', () => {
  assert.equal(esRutaPublica('/login'), true)
  assert.equal(esRutaPublica('/auth/callback'), true)
})

test('las rutas del sistema no son públicas', () => {
  assert.equal(esRutaPublica('/'), false)
  assert.equal(esRutaPublica('/ordenes'), false)
  assert.equal(esRutaPublica('/compras'), false)
})

test('una respuesta rápida de Auth pasa tal cual', async () => {
  const resultado = await esperarConLimite(Promise.resolve('usuario'), 50)
  assert.deepEqual(resultado, { estado: 'ok', valor: 'usuario' })
})

test('si Auth se cuelga, la espera corta en el límite', async () => {
  const colgada = new Promise<string>(() => {})
  const resultado = await esperarConLimite(colgada, 20)
  assert.deepEqual(resultado, { estado: 'sin-respuesta' })
})

test('si Auth truena, también cuenta como sin respuesta', async () => {
  const resultado = await esperarConLimite(Promise.reject(new Error('red')), 50)
  assert.deepEqual(resultado, { estado: 'sin-respuesta' })
})

test('sin sesión no es falla de Auth: es ir al login normal', () => {
  assert.equal(authFallo(null), false)
  assert.equal(authFallo({ name: 'AuthSessionMissingError' }), false)
  assert.equal(authFallo({ name: 'AuthApiError', status: 401 }), false)
})

test('Auth caído sí es falla: error de red o 5xx', () => {
  assert.equal(authFallo({ name: 'AuthRetryableFetchError', status: 0 }), true)
  assert.equal(authFallo({ name: 'AuthApiError', status: 500 }), true)
  assert.equal(authFallo({ name: 'AuthApiError', status: 503 }), true)
  assert.equal(authFallo({ status: 503 }), true)
  assert.equal(authFallo({ name: 'AuthApiError', status: 499 }), false)
  assert.equal(authFallo({ name: 'AuthApiError' }), false)
})

test('el aviso al usuario pide reintentar en unos segundos', () => {
  assert.match(MENSAJE_AUTH_SIN_RESPUESTA, /inténtalo de nuevo/)
})

test('con sesión verificada se pasa', () => {
  const destino = decidirDestino({
    estado: 'ok',
    valor: { hayUsuario: true, error: null },
  })
  assert.equal(destino, 'pasar')
})

test('sin sesión se va al login normal, sin aviso', () => {
  const destino = decidirDestino({
    estado: 'ok',
    valor: { hayUsuario: false, error: { name: 'AuthSessionMissingError' } },
  })
  assert.equal(destino, 'login')
})

test('Auth colgado o caído cierra el paso con aviso', () => {
  assert.equal(decidirDestino({ estado: 'sin-respuesta' }), 'login-con-aviso')
  const destino = decidirDestino({
    estado: 'ok',
    valor: { hayUsuario: false, error: { name: 'AuthApiError', status: 503 } },
  })
  assert.equal(destino, 'login-con-aviso')
})
