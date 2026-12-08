import test from 'node:test'
import assert from 'node:assert/strict'

import {
  construirCuerpoGemini,
  parsearRespuestaGemini,
  PROMPT_EXTRACCION_REQUISICION,
} from './geminiExtraccion.ts'

test('lee el JSON limpio del modelo', () => {
  const items = parsearRespuestaGemini(
    '{"items":[{"codigo_pdf":"13747","cantidad":3,"unidad":"CAJA","descripcion_pdf":"PAPEL PARA MANOS EN ROLLO"}]}',
  )

  assert.deepEqual(items, [
    {
      codigo_pdf: '13747',
      cantidad: 3,
      unidad: 'CAJA',
      descripcion_pdf: 'PAPEL PARA MANOS EN ROLLO',
    },
  ])
})

test('tolera cercas de código y texto alrededor del JSON', () => {
  const items = parsearRespuestaGemini(
    'Aquí están los artículos:\n```json\n{"items":[{"codigo_pdf":"","cantidad":"2","unidad":"pieza","descripcion_pdf":"  escobas   de espiga "}]}\n```',
  )

  assert.deepEqual(items, [
    {
      codigo_pdf: '',
      cantidad: 2,
      unidad: 'PIEZA',
      descripcion_pdf: 'ESCOBAS DE ESPIGA',
    },
  ])
})

test('la cantidad con coma decimal ("6,00") se lee como 6 y no descarta la fila', () => {
  const items = parsearRespuestaGemini(
    JSON.stringify({
      items: [
        { codigo_pdf: '880', cantidad: '6,00', unidad: 'PIEZA', descripcion_pdf: 'TRAPEADOR GRIS' },
        { codigo_pdf: '9773', cantidad: 1, unidad: 'PIEZA', descripcion_pdf: 'CLORO DE 20 LITROS' },
      ],
    }),
  )

  assert.equal(items.length, 2)
  assert.equal(items[0]?.cantidad, 6)
  assert.equal(items[0]?.descripcion_pdf, 'TRAPEADOR GRIS')
})

// La carta del Mercado Hidalgo (8 dic 2026) trae «½ bulto de bolsas
// negras jumbo»: si el modelo devuelve la fracción tal como está
// escrita («½» o «1/2»), la fila se descartaba en silencio y la carta
// leía 5 de 6. Las fracciones se leen como decimal, igual que en la
// ruta de la carta.
test('la cantidad como fracción («½», «1/2», «¼») se lee como decimal y no descarta la fila', () => {
  const items = parsearRespuestaGemini(
    JSON.stringify({
      items: [
        { codigo_pdf: '', cantidad: '½', unidad: 'BULTO', descripcion_pdf: 'BOLSAS NEGRAS JUMBO' },
        { codigo_pdf: '', cantidad: '1/2', unidad: 'BULTO', descripcion_pdf: 'BOLSAS NEGRAS MEDIANAS' },
        { codigo_pdf: '', cantidad: '¼', unidad: 'CAJA', descripcion_pdf: 'GUANTES' },
      ],
    }),
  )

  assert.equal(items.length, 3)
  assert.equal(items[0]?.cantidad, 0.5)
  assert.equal(items[1]?.cantidad, 0.5)
  assert.equal(items[2]?.cantidad, 0.25)
})

test('descarta filas inválidas sin inventar artículos', () => {
  const items = parsearRespuestaGemini(
    JSON.stringify({
      items: [
        { codigo_pdf: '1', cantidad: 0, unidad: 'CAJA', descripcion_pdf: 'CERO' },
        { codigo_pdf: '2', cantidad: -5, unidad: 'CAJA', descripcion_pdf: 'NEGATIVA' },
        { codigo_pdf: '3', cantidad: 'abc', unidad: 'CAJA', descripcion_pdf: 'NO NUMERICA' },
        { codigo_pdf: '4', cantidad: 1, unidad: 'CAJA', descripcion_pdf: '   ' },
        null,
        'basura',
        { codigo_pdf: '5', cantidad: 1.5, unidad: '', descripcion_pdf: 'BUENA' },
      ],
    }),
  )

  assert.deepEqual(items, [
    { codigo_pdf: '5', cantidad: 1.5, unidad: '', descripcion_pdf: 'BUENA' },
  ])
})

test('respuesta basura o sin items devuelve lista vacía', () => {
  assert.deepEqual(parsearRespuestaGemini('no hay nada que leer'), [])
  assert.deepEqual(parsearRespuestaGemini('{"items":[]}'), [])
  assert.deepEqual(parsearRespuestaGemini('{"otra":"cosa"}'), [])
  assert.deepEqual(parsearRespuestaGemini(''), [])
})

test('el cuerpo de la petición lleva el prompt y la imagen en línea', () => {
  const cuerpo = construirCuerpoGemini('image/jpeg', 'QUJD')

  assert.equal(cuerpo.contents.length, 1)
  assert.deepEqual(cuerpo.contents[0].parts[0], {
    text: PROMPT_EXTRACCION_REQUISICION,
  })
  assert.deepEqual(cuerpo.contents[0].parts[1], {
    inline_data: { mime_type: 'image/jpeg', data: 'QUJD' },
  })
  assert.equal(cuerpo.generationConfig.responseMimeType, 'application/json')
})

test('el cuerpo de la petición lleva un PDF en línea con su tipo', () => {
  const cuerpo = construirCuerpoGemini('application/pdf', 'JVBERi0')

  assert.deepEqual(cuerpo.contents[0].parts[1], {
    inline_data: { mime_type: 'application/pdf', data: 'JVBERi0' },
  })
})

test('la unidad se normaliza a singular aunque el modelo la devuelva en plural', () => {
  const items = parsearRespuestaGemini(
    '{"items":[{"codigo_pdf":"","cantidad":2,"unidad":"porrones","descripcion_pdf":"porrones de cloro"}]}',
  )

  assert.equal(items[0]?.unidad, 'PORRON')
})

test('el prompt limita la unidad a la lista permitida', () => {
  assert.ok(PROMPT_EXTRACCION_REQUISICION.includes('PORRON'))
  assert.ok(PROMPT_EXTRACCION_REQUISICION.includes('BULTO'))
  assert.ok(PROMPT_EXTRACCION_REQUISICION.includes('nunca inventes otra unidad'))
})
