import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Fix lectura (5 dic 2026): Gemini primero para todo documento, el
// modal muestra las líneas no leídas y «Leer archivo» relee de verdad.
// Son pines de fuente como los de catchRegistro: el cableado vive en
// el componente y aquí se caza si alguien lo quita.
function fuente(ruta: string): string {
  return readFileSync(new URL(ruta, import.meta.url), 'utf8')
}

test('Gemini acepta PDF además de fotos', () => {
  const src = fuente('../app/(dashboard)/ordenes/extraerConGemini.ts')
  assert.ok(
    src.includes("'application/pdf'"),
    'extraerItemsConGemini sigue aceptando solo imágenes',
  )
})

test('para PDF, Gemini se intenta antes que la capa de texto', () => {
  const src = fuente('../app/(dashboard)/ordenes/ProcesarPdfButton.tsx')
  const ramaPdf = src.slice(
    src.indexOf('if (esPDF)'),
    src.indexOf('// Foto: primero la lee Gemini'),
  )
  assert.ok(
    ramaPdf.includes('intentarLecturaIa'),
    'la rama PDF no intenta Gemini primero',
  )
  assert.ok(
    ramaPdf.indexOf('intentarLecturaIa') < ramaPdf.indexOf('extraerTextoDelPDF'),
    'Gemini debe ir antes que la capa de texto del PDF',
  )
})

test('el modal muestra las líneas que no se pudieron leer', () => {
  const src = fuente('../app/(dashboard)/ordenes/ProcesarPdfButton.tsx')
  assert.ok(
    src.includes('no se pudieron leer'),
    'el modal sigue sin mostrar las líneas no reconocidas',
  )
})

test('Leer archivo relee de verdad: salta la caché del texto y de la IA', () => {
  const src = fuente('../app/(dashboard)/ordenes/ProcesarPdfButton.tsx')
  assert.ok(
    src.includes('forzarRelectura'),
    'handleProcesar no distingue la relectura forzada',
  )
  assert.ok(
    src.includes('handleProcesar(true)'),
    'el botón Leer archivo no fuerza la relectura',
  )
  assert.ok(
    src.includes('cacheTexto.delete(pdfPath)'),
    'la relectura forzada no limpia la caché del texto',
  )
  assert.ok(
    src.includes('cacheTexto.delete(`ia:${pdfPath}`)'),
    'la relectura forzada no limpia la caché de la IA',
  )
})
