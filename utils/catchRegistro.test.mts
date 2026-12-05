import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Regla 7 (Fase 4b): los catch que tragaban el error sin dejar rastro
// ahora lo registran. El comportamiento (fallback) no cambia; solo
// deja de ser invisible. Si alguien quita el registro, este test
// lo caza.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('catch F1: la caché de IA inválida se registra antes de releer', () => {
  const src = fuente('../app/(dashboard)/ordenes/ProcesarPdfButton.tsx')
  assert.ok(
    src.includes("console.warn('Caché de IA inválido"),
    'el catch de la caché de IA sigue sin registrar el fallo',
  )
})

test('catch F2: el fallo de Gemini se registra antes del fallback a Tesseract', () => {
  const src = fuente('../app/(dashboard)/ordenes/ProcesarPdfButton.tsx')
  assert.ok(
    src.includes("console.warn('Gemini no leyó la foto"),
    'el .catch de extraerItemsConGemini sigue sin registrar el fallo',
  )
})

test('catch F3: el fallo del fetch a Gemini se registra', () => {
  const src = fuente('../app/(dashboard)/ordenes/extraerConGemini.ts')
  assert.ok(
    src.includes("console.warn('Gemini no respondió"),
    'el catch del fetch a Gemini sigue sin registrar el fallo',
  )
})

test('catch F4: el fallo al comprobar admin se registra', () => {
  const src = fuente('./supabase/server.ts')
  assert.ok(
    src.includes("console.error('No se pudo comprobar si el usuario es admin"),
    'el catch de esUsuarioAdmin sigue sin registrar el fallo',
  )
})
