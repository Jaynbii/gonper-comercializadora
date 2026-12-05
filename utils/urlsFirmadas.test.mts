import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { SupabaseClient } from '@supabase/supabase-js'
import {
  crearUrlFirmadaPdf,
  URL_OCR_SEGUNDOS,
  URL_VER_SEGUNDOS,
} from './urlsFirmadas.ts'

// URL firmadas (Fase 2, 2026-12-04, Regla 6): `obtenerUrlPDF` (120 s)
// y `obtenerUrlParaOCR` (300 s) eran idénticas salvo los segundos y
// el mensaje (1.00 en el dryer). El flujo compartido vive aquí,
// testeable con un cliente falso; los wrappers en `actions.ts`
// quedan de 1 línea.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

function clienteFalso(
  usuario: { id: string } | null,
  firmado: { data: { signedUrl: string } | null; error: { message: string } | null },
) {
  return {
    auth: { getUser: async () => ({ data: { user: usuario } }) },
    storage: {
      from: () => ({
        createSignedUrl: async () => firmado,
      }),
    },
  } as unknown as SupabaseClient
}

test('urlsFirmadas: vigencia con nombre', () => {
  assert.equal(URL_VER_SEGUNDOS, 120)
  assert.equal(URL_OCR_SEGUNDOS, 300)
})

test('crearUrlFirmadaPdf: devuelve la URL firmada', async () => {
  const url = await crearUrlFirmadaPdf(
    clienteFalso({ id: 'u1' }, { data: { signedUrl: 'https://x/y' }, error: null }),
    'a/b.pdf',
    URL_VER_SEGUNDOS,
    'No se pudo generar el enlace del PDF',
  )
  assert.equal(url, 'https://x/y')
})

test('crearUrlFirmadaPdf: sin usuario lanza No autorizado', async () => {
  await assert.rejects(
    crearUrlFirmadaPdf(
      clienteFalso(null, { data: { signedUrl: 'https://x/y' }, error: null }),
      'a/b.pdf',
      URL_VER_SEGUNDOS,
      'No se pudo generar el enlace del PDF',
    ),
    /No autorizado/,
  )
})

test('crearUrlFirmadaPdf: error de storage o sin datos lanza el mensaje', async () => {
  await assert.rejects(
    crearUrlFirmadaPdf(
      clienteFalso({ id: 'u1' }, { data: null, error: { message: 'fallo' } }),
      'a/b.pdf',
      URL_OCR_SEGUNDOS,
      'No se pudo obtener la URL del PDF para el OCR',
    ),
    /No se pudo obtener la URL del PDF para el OCR/,
  )
  await assert.rejects(
    crearUrlFirmadaPdf(
      clienteFalso({ id: 'u1' }, { data: null, error: null }),
      'a/b.pdf',
      URL_OCR_SEGUNDOS,
      'No se pudo obtener la URL del PDF para el OCR',
    ),
    /No se pudo obtener la URL del PDF para el OCR/,
  )
})

test('urlsFirmadas: actions.ts usa el helper y las constantes', () => {
  const src = fuente('../app/(dashboard)/ordenes/actions.ts')
  assert.ok(src.includes('crearUrlFirmadaPdf('), 'actions.ts no usa el helper compartido')
  assert.ok(src.includes('URL_VER_SEGUNDOS'), 'actions.ts no usa URL_VER_SEGUNDOS')
  assert.ok(src.includes('URL_OCR_SEGUNDOS'), 'actions.ts no usa URL_OCR_SEGUNDOS')
  assert.ok(!src.includes('createSignedUrl(pdfPath, 120)'), 'actions.ts conserva el literal 120')
  assert.ok(!src.includes('createSignedUrl(pdfPath, 300)'), 'actions.ts conserva el literal 300')
})

test('urlsFirmadas: extraerConGemini usa la constante OCR', () => {
  const src = fuente('../app/(dashboard)/ordenes/extraerConGemini.ts')
  assert.ok(src.includes('URL_OCR_SEGUNDOS'), 'extraerConGemini.ts no usa URL_OCR_SEGUNDOS')
  assert.ok(!src.includes('createSignedUrl(pdfPath, 300)'), 'extraerConGemini.ts conserva el literal 300')
})
