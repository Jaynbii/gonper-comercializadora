import { normalizarUnidad, patronUnidades, UNIDADES_COMUNES } from './unidades.ts'
import { quitarAcentos } from './normalizarTexto.ts'

export type ItemRequisicion = {
  codigo_pdf: string
  cantidad: number
  unidad: string
  descripcion_pdf: string
}

export type ResultadoParseo = {
  items: ItemRequisicion[]
  lineasNoReconocidas: string[]
}

const UNIDADES = patronUnidades()

const FILA_REQUISICION = new RegExp(
  `(?:^|\\D)(\\d{3,8})\\s+(\\d+(?:[.,:]\\d{1,3})?)\\s+((?:${UNIDADES})[.,]?\\s+)?((?!\\d).+)$`,
  'i',
)

const FILA_SAT = /^(\d+(?:[.,]\d+)?)\s+[A-Z0-9]+\s*-\s*([A-Za-z]+)\s+(\d{3,8})\s*-\s*(.+)$/i
const FILA_SAT_SIN_GUIONES = /^(\d+(?:[.,]\d+)?)\s+[A-Z0-9]+\s+([A-Za-z]+)\s+(\d{3,8})\s+(.+)$/i

const PALABRAS_ENCABEZADO = [
  'CODIGO', 'CANTIDAD', 'UNIDAD', 'DESCRIPCION', 'PRECIO', 'IMPORTE',
  'SUBTOTAL', 'TOTAL', 'TOTALES', 'IVA', 'RFC', 'FECHA', 'FOLIO',
  'REQUISICION', 'REQUISICIONES', 'DEPARTAMENTO', 'PROVEEDOR', 'PROYECTO',
  'FONDOS', 'POLIZA', 'MAZATLAN', 'PAGINA', 'OFICIO', 'PARTIDA', 'ANEXO',
  'OBSERVACIONES', 'FIRMA', 'SELLO', 'CONDICIONES', 'CLIENTE', 'EXPEDIDO',
  'EMISION', 'REGIMEN', 'DOMICILIO', 'METODO', 'FORMA', 'TIMBRADO', 'SELLO DIGITAL'
]

const PALABRAS_ENCABEZADO_REGEX = new RegExp(
  `\\b(${PALABRAS_ENCABEZADO.join('|')})\\b`,
  'gi',
)

function esLineaInformativa(linea: string) {
  const palabras = quitarAcentos(linea).trim().split(/\s+/).filter(Boolean)
  const coincidencias = quitarAcentos(linea).match(PALABRAS_ENCABEZADO_REGEX) ?? []

  if (coincidencias.length >= 2) return true
  return coincidencias.length === 1 && palabras.length <= 3
}

export function parseCantidad(valor: string): number {
  const limpio = valor.trim()

  // El OCR confunde el punto decimal con dos puntos ("5:00" por "5.00").
  if (limpio.includes(':')) {
    return Number(limpio.replace(':', '.'))
  }

  if (limpio.includes(',') && limpio.includes('.')) {
    if (limpio.lastIndexOf(',') < limpio.lastIndexOf('.')) {
      return Number(limpio.replace(/,/g, ''))
    }
    return Number(limpio.replace(/\./g, '').replace(',', '.'))
  }

  if (limpio.includes(',')) {
    const decimales = limpio.split(',')[1] ?? ''
    return decimales.length === 3
      ? Number(limpio.replace(',', ''))
      : Number(limpio.replace(',', '.'))
  }

  return Number(limpio)
}

/**
 * LIMPIEZA AGRESIVA: Corta la descripción en el primer precio decimal que
 * encuentre, y elimina cualquier texto basura del SAT que venga después.
 * Además quita la basura que el OCR deja pegada al final de la descripción
 * (letras sueltas, restos de precios mal leídos, guiones): en una foto,
 * el texto de las columnas vecinas se cuela en la fila ("ROLLO E",
 * "MANOS ANE16 - A7E.16", "MANOS O"). Los números internos de la
 * descripción (12/200) se conservan: solo se tocan los tokens del final.
 * Un número suelto al final NO es basura por sí solo: los nombres reales
 * llevan números ("400", "12/200"). Por eso aquí solo se quitan los
 * decimales (restos de precio) y los enteros de 1 dígito o de 4+ dígitos;
 * los enteros de 2-3 dígitos los decide el paso 5 según lo que tengan
 * antes ("JUMBO 400" se queda, "KGS. 38" se va).
 */
const TOKEN_BASURA_FINAL =
  /^(?:\d+[.,]\d+|\d{4,}(?:[.,]\d+)?|\d|[A-Za-zÁÉÍÓÚÜÑ]|[^\p{L}\p{N}]+)$/u
// Letras y dígitos mezclados ("ANE16", "A7E.16"): un precio mal leído.
// Se exceptúan las medidas tipo 12/200, que sí son parte del nombre.
const TOKEN_MIXTO_BASURA =
  /^(?![\d/]+$)(?=[^ ]*[A-Za-zÁÉÍÓÚÜÑ])(?=[^ ]*\d)[^ ]+$/u

function esTokenBasura(token: string) {
  return TOKEN_BASURA_FINAL.test(token) || TOKEN_MIXTO_BASURA.test(token)
}

// Paso 1 de limpiarDescripcion: corta desde el primer número decimal
// (ej. 614.00, 635.00) hacia adelante. Esto elimina precios, importes
// y textos como "02 - Sí Objeto De Impuesto".
export function cortarEnPrecio(texto: string): string {
  return texto.split(/\s+\d+(?:[.,]\d{2,3})\b/)[0]
}

// Paso 2 de limpiarDescripcion: elimina basura adicional del SAT por
// si acaso (el objeto de impuesto, el IVA y el IMPORTE que a veces
// vienen pegados después de la descripción).
export function quitarBasuraSat(texto: string): string {
  return texto
    .replace(/\b\d{2}\s*-\s*S[ií]\s*objeto\s*de\s*impuesto\b/gi, '')
    .replace(/\bIVA\s*:.*$/gi, '')
    .replace(/\bIMPORTE\b.*$/gi, '')
}

// Paso 3 de limpiarDescripcion: limpieza estándar de caracteres —
// quita lo que encabeza sin ser letra, lo que no pertenece al nombre
// y la puntuación que cuelga al final.
export function limpiarCaracteres(texto: string): string {
  return texto
    .replace(/^[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+/u, '')
    .replace(/[^\p{L}\p{N}\s/#,.+-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[\s/#,.+-]+|[\s/#,.+-]+$/g, '')
}

// Paso 4 de limpiarDescripcion: quita los tokens basura del final y
// una letra suelta del inicio. No muta la entrada: trabaja sobre una
// copia, como el bucle original sobre el arreglo local.
export function quitarTokensBasuraFinal(tokens: string[]): string[] {
  const limpios = [...tokens]
  while (limpios.length > 0 && esTokenBasura(limpios[limpios.length - 1])) {
    limpios.pop()
  }
  while (limpios.length > 0 && /^[A-Za-zÁÉÍÓÚÜÑ]$/.test(limpios[0])) {
    limpios.shift()
  }
  return limpios
}

// Palabras reales de 2 letras: un nombre sí puede terminar en una
// de estas (aunque en este catálogo no se ha visto), así que nunca
// se quitan; la basura del OCR ("AE", "BS", "TA", "CA") nunca es
// una de estas.
const PALABRAS_CORTAS_REALES = new Set([
  'DE', 'EN', 'EL', 'LA', 'UN', 'ES', 'SE', 'SU', 'AL',
  'MI', 'TU', 'SI', 'NO', 'YA', 'ME', 'TE', 'LE', 'LO',
])

// Clasificadores de la cola de basura del paso 5 de
// limpiarDescripcion (antes closures dentro de la función).
export function esUnidadConocida(token: string): boolean {
  const mayus = token.toUpperCase()
  return (
    (UNIDADES_COMUNES as readonly string[]).includes(mayus) ||
    normalizarUnidad(mayus) !== mayus
  )
}

// Palabra real del nombre: 3+ letras que no es una unidad conocida.
export function esPalabraNombre(token: string): boolean {
  return /^[A-Za-zÁÉÍÓÚÜÑ]{3,}$/.test(token) && !esUnidadConocida(token)
}

// Fragmento de N letras que no es una unidad conocida ("DES", "LO",
// "TENO", "BAÑOS"): resto de la columna vecina que el OCR pegó al
// final del nombre.
function esFragmentoDeLongitud(token: string, forma: RegExp): boolean {
  if (!forma.test(token)) return false
  // OJO: normalizarUnidad devuelve MAYÚSCULAS, así que la comparación
  // debe hacerse en la misma caja: el OCR del teléfono devuelve la cola
  // a veces en Title Case ("Des Lo") o minúsculas y la regla no la
  // atrapaba — los tests solo alimentaban MAYÚSCULAS y pasaban.
  return !esUnidadConocida(token.toUpperCase())
}

export function esFragmentoCorto(token: string): boolean {
  return esFragmentoDeLongitud(token, /^[A-Za-zÁÉÍÓÚÜÑ]{2,3}$/)
}

// Fragmento de 4 letras ("TENO", "BAÑOS"): solo cuenta como cola
// cuando hay evidencia fuerte; solo no se toca ("PINO AZUL" es un
// nombre real). Las unidades de 4 letras ("CAJA", "KILO") no son
// fragmentos.
export function esFragmentoCuatro(token: string): boolean {
  return esFragmentoDeLongitud(token, /^[A-Za-zÁÉÍÓÚÜÑ]{4}$/)
}

export function esEntero(token: string): boolean {
  return /^\d+$/.test(token)
}

export function esPuntuacionSola(token: string): boolean {
  return /^[^\p{L}\p{N}]+$/u.test(token)
}

function esPalabraRealCorta(token: string): boolean {
  return PALABRAS_CORTAS_REALES.has(token.toUpperCase())
}

export type TipoTokenCola =
  | 'corto'
  | 'cuatro'
  | 'enteroFuerte'
  | 'entero'
  | 'letra'
  | 'puntuacion'
  | 'fin'

// El entero de la cola: un número de 4+ dígitos siempre es resto de
// precio. Uno de 2-3 dígitos solo sigue en la cola si NO sigue a una
// palabra real del nombre (es medida del producto: "JUMBO 400"); si
// sigue a una unidad, un fragmento o un número, es resto del precio.
export function tipoEnteroCola(token: string, anterior: string | undefined): TipoTokenCola {
  if (token.length >= 4) return 'enteroFuerte'
  if (anterior !== undefined && esPalabraNombre(anterior)) return 'fin'
  return 'entero'
}

export function tipoTokenCola(token: string, anterior: string | undefined): TipoTokenCola {
  if (esFragmentoCorto(token)) return 'corto'
  if (esFragmentoCuatro(token)) return 'cuatro'
  if (esEntero(token)) return tipoEnteroCola(token, anterior)
  if (/^[A-Za-zÁÉÍÓÚÜÑ]$/.test(token)) return 'letra'
  if (esPuntuacionSola(token)) return 'puntuacion'
  return 'fin'
}

export type MedidaCola = {
  cola: number
  fragmentosCortos: number
  fragmentos: number
  evidenciaFuerte: boolean
}

// Mide la cola de basura desde el final: cuántos tokens, cuántos
// fragmentos cortos, cuántos fragmentos y si hay evidencia fuerte
// (número de 4+ dígitos o puntuación sola).
export function medirColaBasura(tokens: string[]): MedidaCola {
  const medida: MedidaCola = { cola: 0, fragmentosCortos: 0, fragmentos: 0, evidenciaFuerte: false }
  for (let i = tokens.length - 1; i >= 0; i--) {
    const tipo = tipoTokenCola(tokens[i], tokens[i - 1])
    if (tipo === 'fin') break
    medida.cola++
    if (tipo === 'corto') {
      medida.fragmentosCortos++
      medida.fragmentos++
    } else if (tipo === 'cuatro') {
      medida.fragmentos++
    } else if (tipo === 'enteroFuerte' || tipo === 'puntuacion') {
      medida.evidenciaFuerte = true
    }
  }
  return medida
}

// Fragmento final de 2 letras ("BS", "TA", "CA"): un nombre real no
// termina en una palabra de 2 letras que no sea medida (las medidas
// de 2 letras como "KG" están protegidas como unidades).
function esFragmentoDosLetrasFinal(tokens: string[]): boolean {
  const ultimoToken = tokens[tokens.length - 1]
  return (
    ultimoToken !== undefined &&
    /^[A-Za-zÁÉÍÓÚÜÑ]{2}$/.test(ultimoToken) &&
    esFragmentoCorto(ultimoToken)
  )
}

function colaTieneLetraSuelta(tokens: string[], cola: number): boolean {
  return tokens
    .slice(tokens.length - cola)
    .some((token) => /^[A-Za-zÁÉÍÓÚÜÑ]$/.test(token))
}

// Fragmento de 2 letras que sigue a una palabra real del nombre
// ("CEPILLO IXTLE BS").
function dosLetrasTrasPalabra(tokens: string[], cola: number): boolean {
  const tokenAntesDeCola = tokens[tokens.length - cola - 1]
  return (
    cola === 1 &&
    tokenAntesDeCola !== undefined &&
    esPalabraNombre(tokenAntesDeCola)
  )
}

// Fragmento de 2 letras que sigue a una unidad ("CLORO DE 20 LITROS
// Ae", requisición 20345: el "Ae" es resto de la columna del precio,
// no parte del nombre). No se quita si es una palabra real de 2
// letras.
function dosLetrasTrasUnidad(tokens: string[], cola: number): boolean {
  const tokenAntesDeCola = tokens[tokens.length - cola - 1]
  const ultimoToken = tokens[tokens.length - 1]
  return (
    cola === 1 &&
    tokenAntesDeCola !== undefined &&
    ultimoToken !== undefined &&
    esUnidadConocida(tokenAntesDeCola) &&
    !esPalabraRealCorta(ultimoToken)
  )
}

// La cola se quita por el fragmento de 2 letras si la cola trae una
// letra suelta ("E CA"), si es el único token de la cola y sigue a
// una palabra real ("CEPILLO IXTLE BS"), o si sigue a una unidad
// ("CLORO DE 20 LITROS Ae"). No se quita si sigue a un número
// ("500 ML" se queda: ML sigue a 500) ni si es una palabra real de
// 2 letras.
export function quitarPorDosLetras(tokens: string[], medida: MedidaCola): boolean {
  if (!esFragmentoDosLetrasFinal(tokens)) return false
  if (colaTieneLetraSuelta(tokens, medida.cola)) return true
  return (
    dosLetrasTrasPalabra(tokens, medida.cola) ||
    dosLetrasTrasUnidad(tokens, medida.cola)
  )
}

// Un número suelto al final de la cola solo se quita si no sigue a
// una palabra real del nombre ("KGS. 38" se va; "JUMBO 400" se queda).
export function quitarPorEnteroSuelto(tokens: string[], medida: MedidaCola): boolean {
  const ultimoToken = tokens[tokens.length - 1]
  const tokenAntesDeCola = tokens[tokens.length - medida.cola - 1]
  return (
    medida.cola === 1 &&
    ultimoToken !== undefined &&
    esEntero(ultimoToken) &&
    !(tokenAntesDeCola !== undefined && esPalabraNombre(tokenAntesDeCola))
  )
}

// La cola solo se quita con evidencia: 2+ fragmentos cortos, o un
// fragmento de 2 letras con respaldo, o evidencia fuerte con un
// fragmento, o un entero suelto. Se exige que queden 2+ tokens para
// no tocar nombres cortos ("TANQUE DE GAS").
export function decidirQuitarCola(tokens: string[], medida: MedidaCola): boolean {
  if (tokens.length - medida.cola < 2) return false
  if (medida.fragmentosCortos >= 2) return true
  if (quitarPorDosLetras(tokens, medida)) return true
  if (medida.evidenciaFuerte && medida.fragmentos >= 1) return true
  return quitarPorEnteroSuelto(tokens, medida)
}

// Paso 5 de limpiarDescripcion: quita la cola de basura que el OCR
// pega al final de la descripción (restos de las columnas vecinas).
// No muta la entrada: devuelve los tokens sin la cola, o los mismos
// si no hay evidencia para quitarla.
export function quitarColaOcr(tokens: string[]): string[] {
  const medida = medirColaBasura(tokens)
  if (!decidirQuitarCola(tokens, medida)) return tokens
  return tokens.slice(0, tokens.length - medida.cola)
}

function limpiarDescripcion(texto: string) {
  let limpio = texto.replace(/\s+/g, ' ').trim()

  limpio = limpiarCaracteres(quitarBasuraSat(cortarEnPrecio(limpio)))

  // 4. Quitar los tokens basura del final y una letra suelta del inicio.
  const tokens = quitarTokensBasuraFinal(limpio.split(' ').filter(Boolean))

  // 5. Quitar la cola de basura (ver quitarColaOcr): el OCR a veces
  // pega al final de la descripción restos de las columnas vecinas.
  const sinCola = quitarColaOcr(tokens)
  // Al quitar la cola puede quedar puntuación colgando ("KGS." de
  // "KGS. 38"); se limpia el final como en el paso 3.
  limpio = sinCola.join(' ').replace(/[\s/#,.+-]+$/g, '')

  return limpio.toUpperCase()
}

// Una fila de requisición real tiene cantidades pequeñas (unidades,
// cajas, galones) y una descripción que es un nombre de producto.
// El OCR a veces junta el encabezado o el pie en una línea que
// parece fila ("2026 1 CAJA E In", "004 46080 CAJA Omo"): esas
// filas inventadas se descartan aquí en vez de llegar al modal.
const CANTIDAD_MAXIMA_PLAUSIBLE = 10000

function esFilaPlausible(cantidad: number, descripcion: string): boolean {
  if (
    !Number.isFinite(cantidad) ||
    cantidad <= 0 ||
    cantidad > CANTIDAD_MAXIMA_PLAUSIBLE
  ) {
    return false
  }
  const tokens = descripcion.split(' ').filter(Boolean)
  // El nombre del producto tiene al menos una palabra de 3+ letras;
  // restos como "E IN" no son un artículo.
  return tokens.some((token) => /[A-Za-zÁÉÍÓÚÜÑ]{3,}/.test(token))
}

function separarUnidadAlInicio(descripcion: string, unidad: string) {
  const [primera, ...resto] = descripcion.split(' ')
  if (!primera || primera.length < 4 || resto.length === 0) {
    return { unidad, descripcion }
  }
  const posible = normalizarUnidad(primera.slice(1))
  if (
    !(UNIDADES_COMUNES as readonly string[]).includes(posible) ||
    normalizarUnidad(primera) === posible
  ) {
    return { unidad, descripcion }
  }
  return { unidad: posible, descripcion: resto.join(' ') }
}

const SOLO_CODIGO = /^\d{3,8}$/
const CODIGO_Y_CANTIDAD = /^\d{3,8}\s+\d+(?:[.,]\d{1,3})?$/
const EMPIEZA_CON_CANTIDAD = /^\d+(?:[.,]\d{1,3})?(?:\s+|$)/
const COLA_DE_UNIDAD = new RegExp(`^\\d{3,8}\\s+\\d+(?:[.,]\\d{1,3})?\\s+(?:${UNIDADES})[.,]?$`, 'i')
const ES_SOLO_NUMERO = /^\d+(?:[.,]\d+)?$/
const ES_UNIDAD_SAT = /^[A-Z0-9]+\s*-\s*[A-Za-z]+$/
const ES_CODIGO_DESC_SAT = /^\d{3,8}\s*-\s*(.+)$/

// Fila SAT partida en tres líneas: número solo, unidad SAT y código
// con descripción ("15280", "H87 - PIEZA", "13747 - PAPEL...").
export function uneTresLineas(linea: string, siguiente: string | undefined, subsiguiente: string | undefined): boolean {
  return (
    ES_SOLO_NUMERO.test(linea) &&
    siguiente !== undefined &&
    ES_UNIDAD_SAT.test(siguiente) &&
    subsiguiente !== undefined &&
    ES_CODIGO_DESC_SAT.test(subsiguiente)
  )
}

// Código solo seguido de una línea que empieza con cantidad
// ("13747", "3.00 CAJAS...").
export function uneCodigoConCantidad(linea: string, siguiente: string | undefined): boolean {
  return (
    siguiente !== undefined &&
    SOLO_CODIGO.test(linea) &&
    !SOLO_CODIGO.test(siguiente) &&
    EMPIEZA_CON_CANTIDAD.test(siguiente)
  )
}

// Dos líneas son una sola fila partida por el OCR cuando la primera
// es código solo + cantidad, código + cantidad, código + cantidad +
// unidad, o la fila SAT en tres líneas.
export function debeUnirse(linea: string, siguiente: string | undefined, subsiguiente: string | undefined): boolean {
  if (siguiente === undefined) return false
  if (uneTresLineas(linea, siguiente, subsiguiente)) return true
  if (uneCodigoConCantidad(linea, siguiente)) return true
  if (CODIGO_Y_CANTIDAD.test(linea)) return true
  if (COLA_DE_UNIDAD.test(linea)) return true
  return ES_SOLO_NUMERO.test(linea) && ES_UNIDAD_SAT.test(siguiente)
}

// Una pasada de unión sobre las líneas: junta cada par que
// debeUnirse y dice si cambió algo (el bucle de 3 pasadas repite
// hasta que ya no hay nada que juntar).
export function unirUnaPasada(lineas: string[]): { unidas: string[]; huboCambio: boolean } {
  const unidas: string[] = []
  let huboCambio = false
  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i]
    const siguiente = lineas[i + 1]
    const subsiguiente = lineas[i + 2]

    if (debeUnirse(linea, siguiente, subsiguiente)) {
      if (uneTresLineas(linea, siguiente, subsiguiente)) {
        unidas.push(`${linea} ${siguiente} ${subsiguiente}`)
        i += 2
      } else {
        unidas.push(`${linea} ${siguiente}`)
        i++
      }
      huboCambio = true
    } else {
      unidas.push(linea)
    }
  }
  return { unidas, huboCambio }
}

function unirLineasPartidas(lineas: string[]) {
  let actual = lineas
  for (let pasada = 0; pasada < 3; pasada++) {
    const { unidas, huboCambio } = unirUnaPasada(actual)
    actual = unidas
    if (!huboCambio) break
  }
  return actual
}

function esLineaUtilParaRevision(linea: string) {
  if (linea.length < 3) return false
  if (/^\d{1,4}$/.test(linea)) return false
  if (esLineaInformativa(linea)) return false
  if (!/\p{L}/u.test(linea) && !/\d{3,8}\s+\d{3,8}/.test(linea)) return false
  return true
}

const RE_ENCABEZADO_COLUMNAS = /CODIGO.*CANTIDAD.*UNIDAD.*DESCRIPCION/i
const RE_FIN_BLOQUE = /\b(SUBTOTAL|TOTAL|IVA|FIRMA|OBSERVACIONES|CONDICIONES)\b/i
const RE_SOLO_CODIGOS = /^\d{3,8}(?:\s+\d{3,8})*$/
const RE_CANTIDAD_UNIDAD = new RegExp(`(\\d+(?:[.,:]\\d{1,3})?)\\s*((?:${UNIDADES})[.,]?)(?=\\s|$)`, 'gi')

// Las líneas de solo códigos tras el encabezado de columnas
// ("ART0001 ART0002", "ART0003"...).
export function extraerCodigosBloque(lineas: string[], desde: number): { codigos: string[]; indices: number[]; siguiente: number } {
  const codigos: string[] = []
  const indices: number[] = []
  let indice = desde
  while (indice < lineas.length) {
    const linea = lineas[indice].trim()
    if (!RE_SOLO_CODIGOS.test(linea)) break
    codigos.push(...linea.split(/\s+/))
    indices.push(indice)
    indice++
  }
  return { codigos, indices, siguiente: indice }
}

// Las líneas de cantidad+unidad tras los códigos, hasta el máximo
// de códigos ("10 PIEZA 5 CAJA", "3 LITRO"...). Las cantidades en
// cero o no finitas se descartan.
export function extraerCantidadesBloque(
  lineas: string[],
  desde: number,
  maximo: number,
): { cantidades: { cantidad: number; unidad: string }[]; indices: number[]; siguiente: number } {
  const cantidades: { cantidad: number; unidad: string }[] = []
  const indices: number[] = []
  let indice = desde
  while (indice < lineas.length && cantidades.length < maximo) {
    const linea = lineas[indice].trim()
    const coincidencias = [...linea.matchAll(RE_CANTIDAD_UNIDAD)]
    if (coincidencias.length === 0) break

    for (const coincidencia of coincidencias) {
      const cantidad = parseCantidad(coincidencia[1])
      if (Number.isFinite(cantidad) && cantidad > 0) {
        cantidades.push({ cantidad, unidad: normalizarUnidad(coincidencia[2]) })
      }
    }
    indices.push(indice)
    indice++
  }
  return { cantidades, indices, siguiente: indice }
}

// Las líneas de descripción tras las cantidades, hasta el máximo de
// códigos. Se corta en un nuevo encabezado o en el fin del bloque
// ("TOTAL..."), y las líneas de menos de 3 letras se saltan sin
// contar.
export function extraerDescripcionesBloque(
  lineas: string[],
  desde: number,
  maximo: number,
): { descripciones: string[]; indices: number[]; siguiente: number } {
  const descripciones: string[] = []
  const indices: number[] = []
  let indice = desde
  while (indice < lineas.length && descripciones.length < maximo) {
    const linea = lineas[indice].trim()
    if (RE_ENCABEZADO_COLUMNAS.test(quitarAcentos(linea))) break
    if (RE_FIN_BLOQUE.test(quitarAcentos(linea))) break

    const descripcion = limpiarDescripcion(linea)
    if (descripcion.length >= 3) {
      descripciones.push(descripcion)
      indices.push(indice)
    }
    indice++
  }
  return { descripciones, indices, siguiente: indice }
}

// Arma los ítems del bloque: código, cantidad y unidad por posición,
// quitando la unidad que se coló al inicio de la descripción.
export function armarItemsBloque(
  codigos: string[],
  cantidades: { cantidad: number; unidad: string }[],
  descripciones: string[],
): ItemRequisicion[] {
  return codigos.map((codigo, posicion) => {
    const ajuste = separarUnidadAlInicio(descripciones[posicion], cantidades[posicion].unidad)
    return {
      codigo_pdf: codigo,
      cantidad: cantidades[posicion].cantidad,
      unidad: ajuste.unidad,
      descripcion_pdf: ajuste.descripcion,
    }
  })
}

function parsearBloquesColumnas(lineas: string[]): { items: ItemRequisicion[], consumidas: Set<number> } {
  const sinResultado = { items: [], consumidas: new Set<number>() }
  const indiceEncabezado = lineas.findIndex((linea) => RE_ENCABEZADO_COLUMNAS.test(quitarAcentos(linea)))
  if (indiceEncabezado < 0) return sinResultado

  const { codigos, indices: indicesCodigos, siguiente: trasCodigos } = extraerCodigosBloque(lineas, indiceEncabezado + 1)
  if (codigos.length === 0) return sinResultado

  const { cantidades, indices: indicesCantidades, siguiente: trasCantidades } = extraerCantidadesBloque(lineas, trasCodigos, codigos.length)
  if (cantidades.length !== codigos.length) return sinResultado

  const { descripciones, indices: indicesDescripciones } = extraerDescripcionesBloque(lineas, trasCantidades, codigos.length)
  if (descripciones.length !== codigos.length) return sinResultado

  return {
    items: armarItemsBloque(codigos, cantidades, descripciones),
    consumidas: new Set([...indicesCodigos, ...indicesCantidades, ...indicesDescripciones]),
  }
}

// Carta de entrega (Mercado Municipal "José María Pino Suárez",
// 19/10/2026): otra forma en que piden material. No es una tabla — es
// una lista de viñetas "cantidad unidad descripción", sin códigos ni
// precios:
//   • 2 porron de cloro
//   • ½ bulto de bolsas negras medianas
//   • 5 escobas de espiga reforzadas
// La detección exige la frase de la carta ("se hace entrega del
// siguiente material") con 2+ líneas de viñeta, o 2+ líneas que
// empiezan con viñeta y cantidad sin que haya encabezado de tabla.
// La frase sola no basta: las requisiciones en tabla dicen "SE
// SOLICITA EL SIGUIENTE MATERIAL" en Observaciones. Y la viñeta sola
// tampoco roba filas de la tabla: el encabezado de columnas la frena.
const FRACCIONES_VINETA: Record<string, number> = {
  '½': 0.5,
  '¼': 0.25,
  '¾': 0.75,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 0.125,
  '⅜': 0.375,
  '⅝': 0.625,
  '⅞': 0.875,
}

// El OCR del teléfono pega la cantidad a la palabra ("2porrones",
// "5escobas"), así que el espacio tras la cantidad es opcional.
// OJO: con \s* la fracción "1/2" se rompería ("1" + "/2 ..."), por
// eso la alternativa \d+/\d+ va primero: se intenta antes que \d+.
const CANTIDAD_VINETA =
  '(?:\\d+/\\d+|\\d+(?:[.,:]\\d{1,3})?|[½¼¾⅓⅔⅛⅜⅝⅞])'
const LINEA_VINETA = new RegExp(
  `^(?:[•\\-\\*·▪◦–—]\\s*)?(${CANTIDAD_VINETA})\\s*(.+)$`,
  'u',
)
const LINEA_VINETA_CON_MARCA = new RegExp(
  `^[•\\-\\*·▪◦–—]\\s*${CANTIDAD_VINETA}\\s*\\S`,
  'u',
)

export function parseCantidadVineta(valor: string): number {
  const limpio = valor.trim()
  if (FRACCIONES_VINETA[limpio] !== undefined) return FRACCIONES_VINETA[limpio]
  const fraccion = limpio.match(/^(-?\d+)\s*\/\s*(\d+)$/)
  if (fraccion) {
    const denominador = Number(fraccion[2])
    return denominador === 0 ? NaN : Number(fraccion[1]) / denominador
  }
  return parseCantidad(limpio)
}

const esUnidadCarta = (token: string) =>
  (UNIDADES_COMUNES as readonly string[]).includes(normalizarUnidad(token))

// El 5 leído como "S" pegada a la palabra ("Scepillos", foto de la
// carta Pino Suárez con el preprocesado de la app): S mayúscula
// seguida de 3+ minúsculas. El mínimo de 3 deja fuera "Se"/"Sin"/
// "Sal", que sí son palabras reales.
const CINCO_COMO_S = /^S[a-záéíóúüñ]{3,}$/

// El OCR del teléfono deforma las viñetas de la carta de varias formas
// vistas en la foto real del Mercado Pino Suárez:
//  - la viñeta • sale como "e" o "+" ("e 2porrones de cloro");
//  - la cantidad va pegada a la palabra ("2porrones", "5escobas");
//  - el ½ desaparece ("e bulto de bolsas..."), sale como "Ya"/"Ys"
//    pegado a la unidad ("Yabulto", "Ysbulto") o como una "Y" suelta
//    ("e Y bulto de bolsas...");
//  - el 5 sale como "S" pegada a la palabra ("e Scepillos de mango
//    largo", con el preprocesado de la app).
// Antes de detectar la carta, cada línea se canoniza: la marca se
// vuelve "•", el artefacto de ½ se vuelve "½", la "S" que es un 5 se
// vuelve "5" y una línea que empieza por una unidad conocida sin
// cantidad se lee como ½ (es el único caso en que la cantidad se
// pierde del todo). Solo se usa en la ruta de la carta; la tabla y
// la factura no pasan por aquí.
// Paso 1 de normalizarLineaCarta: la marca de viñeta → "•". La "e"
// solo es marca cuando lo que sigue es una cantidad, una unidad
// conocida, el 5 leído como S pegada a la palabra ("e Scepillos...")
// o el ½ leído como una "Y" suelta antes de la unidad ("e Y
// bulto..."): una línea que empiece por una palabra con "e"
// ("Escobas de espiga...") no se toca.
export function normalizarMarcaVineta(texto: string): string {
  const marca = texto.match(/^[•\-\*·▪◦–—+]\s*/)
  if (marca) {
    return `• ${texto.slice(marca[0].length)}`.trimEnd()
  }
  const conE = texto.match(/^e\s+(.+)$/i)
  if (conE) {
    return marcaConE(conE[1]) ? `• ${conE[1]}` : texto
  }
  const pegada = texto.match(/^e(.+)$/i)
  if (pegada) {
    return marcaPegadaE(pegada[1]) ?? texto
  }
  return texto
}

// Lo que sigue a la "e" es marca de viñeta cuando es cantidad,
// unidad conocida, el 5 como S pegada, o una "Y" suelta antes de
// una unidad.
function marcaConE(siguiente: string): boolean {
  const tokensSiguiente = siguiente.split(/\s+/)
  const primerToken = tokensSiguiente[0] ?? ''
  const segundoToken = tokensSiguiente[1] ?? ''
  return (
    /^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞])/.test(primerToken) ||
    esUnidadCarta(primerToken) ||
    CINCO_COMO_S.test(primerToken) ||
    (/^y$/i.test(primerToken) && esUnidadCarta(segundoToken))
  )
}

// "e2porrones..." o "eScepillos...": la "e" pegada a la cantidad.
function marcaPegadaE(restoPegado: string): string | null {
  if (/^\d/.test(restoPegado)) {
    return `• ${restoPegado}`
  }
  if (CINCO_COMO_S.test(restoPegado.split(/\s+/)[0] ?? '')) {
    return `• 5 ${restoPegado.slice(1)}`
  }
  return null
}

// Paso 2.5 de normalizarLineaCarta: artefactos del 5 y del ½ en el
// primer token tras la viñeta: "Scepillos" (el 5 leído como S pegada
// a la palabra) y "Y" suelta (el ½ leído como una letra) antes de una
// unidad. Solo con marca de viñeta: sin ella, una línea que empiece
// por una palabra con S ("Saludos", "Sin otro particular") no se
// toca. El falso positivo que queda: una viñeta sin cantidad que
// empiece por una palabra real con S ("Sosa cáustica") se leería
// como "5 osa cáustica" — se corrige en el modal, y sin esta regla
// esa línea se perdía entera.
export function repararArtefactosCantidad(resto: string, prefijo: string): string | null {
  if (!prefijo) return null
  const tokensResto = resto.split(/\s+/).filter(Boolean)
  const primerResto = tokensResto[0] ?? ''
  if (CINCO_COMO_S.test(primerResto)) {
    return `${prefijo}5 ${resto.slice(1)}`
  }
  const segundoResto = tokensResto[1] ?? ''
  if (/^y$/i.test(primerResto) && esUnidadCarta(segundoResto)) {
    return `${prefijo}½ ${resto.slice(primerResto.length).trimStart()}`
  }
  return null
}

// Paso 3 de normalizarLineaCarta: "Yabulto" / "Ysbulto" / "%bulto":
// el ½ pegado a la unidad. El resto del token debe ser una unidad de
// 2+ letras: "Ya" + "m" (METRO) no basta, que "Yam..." no es un
// artefacto.
export function repararMedioPegado(resto: string, prefijo: string): string | null {
  const tokens = resto.split(/\s+/).filter(Boolean)
  const primer = tokens[0] ?? ''
  const artefacto = primer.match(/^(ya|ys|%)(.+)$/i)
  if (artefacto) {
    const restoToken = artefacto[2]
    if (restoToken.length >= 2 && esUnidadCarta(restoToken)) {
      return `${prefijo}½ ${restoToken}${resto.slice(primer.length)}`
    }
  }
  return null
}

// Paso 4 de normalizarLineaCarta: sin cantidad y empieza por unidad
// conocida ("bulto de bolsas negras medianas"): es el ½ que el OCR
// se comió.
export function completarCantidadPerdida(resto: string, prefijo: string): string | null {
  const tokens = resto.split(/\s+/).filter(Boolean)
  const primer = tokens[0] ?? ''
  if (
    primer &&
    !/^(?:\d|[½¼¾⅓⅔⅛⅜⅝⅞])/.test(primer) &&
    esUnidadCarta(primer)
  ) {
    return `${prefijo}½ ${resto}`
  }
  return null
}

function normalizarLineaCarta(linea: string): string {
  let texto = linea.trim()
  if (!texto) return texto

  // 1. La marca de viñeta ("•", "-", "*", la "e" del sobre, el 5 que
  // el OCR lee como S...) se unifica a "•".
  texto = normalizarMarcaVineta(texto)

  // 2. Resto después de la marca (o la línea entera si no hay marca).
  const conMarca = texto.match(/^•\s*(.*)$/)
  const resto = conMarca ? conMarca[1] : texto
  const prefijo = conMarca ? '• ' : ''

  // 2.5. Artefactos del 5 y del ½. 3. El medio pegado a la unidad.
  // 4. Sin cantidad y empieza por unidad conocida.
  return (
    repararArtefactosCantidad(resto, prefijo) ??
    repararMedioPegado(resto, prefijo) ??
    completarCantidadPerdida(resto, prefijo) ??
    texto
  )
}

function parsearLineaVineta(linea: string): ItemRequisicion | null {
  const match = linea.trim().match(LINEA_VINETA)
  if (!match) return null

  const cantidad = parseCantidadVineta(match[1])
  const resto = match[2].trim()
  const tokens = resto.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return null

  let unidad = ''
  let descripcionTexto = resto
  const posibleUnidad = normalizarUnidad(tokens[0])
  if ((UNIDADES_COMUNES as readonly string[]).includes(posibleUnidad)) {
    unidad = posibleUnidad
    descripcionTexto = tokens.slice(1).join(' ')
  } else {
    // Sin unidad ("5 escobas de espiga reforzadas"): pieza.
    unidad = 'PIEZA'
  }
  // "2 porron de cloro" → la descripción es "cloro", no "de cloro".
  descripcionTexto = descripcionTexto.replace(/^de\s+/i, '')

  const descripcion = limpiarDescripcion(descripcionTexto)
  if (!esFilaPlausible(cantidad, descripcion) || descripcion.length < 3) {
    return null
  }
  // Sin código: el artículo se vincula por nombre como cualquier otro
  // sin vincular; no se inventa código ni precio.
  return { codigo_pdf: '', cantidad, unidad, descripcion_pdf: descripcion }
}

function esCartaEntrega(lineas: string[]): boolean {
  const texto = lineas.join('\n')
  const tieneFrase = /se\s+hace\s+entrega/i.test(quitarAcentos(texto))
  const tieneEncabezadoTabla = lineas.some((linea) =>
    RE_ENCABEZADO_COLUMNAS.test(quitarAcentos(linea)),
  )
  if (tieneEncabezadoTabla) return false
  const vinetasConMarca = lineas.filter((linea) =>
    LINEA_VINETA_CON_MARCA.test(linea.trim()),
  )
  if (vinetasConMarca.length >= 2) return true
  const lineasItem = lineas.filter((linea) => LINEA_VINETA.test(linea.trim()))
  return tieneFrase && lineasItem.length >= 2
}

export function parsearCartaEntrega(lineas: string[]): ResultadoParseo | null {
  // El OCR deforma las viñetas: se detecta y se lee sobre las líneas
  // canonizadas, pero las no reconocidas se reportan con su texto
  // original para que la revisión muestre lo que de verdad se leyó.
  const lineasCarta = lineas.map(normalizarLineaCarta)
  if (!esCartaEntrega(lineasCarta)) return null

  const items: ItemRequisicion[] = []
  const lineasNoReconocidas: string[] = []

  for (const lineaOriginal of lineas) {
    // El OCR junta dos viñetas en una línea: se parte ANTES de
    // canonizar, para que la segunda viñeta también se vuelva "•" y
    // se lea como artículo propio en vez de tragarse en la descripción.
    const piezas = partirLineaDobleCarta(lineaOriginal).map(normalizarLineaCarta)
    for (const pieza of piezas) {
      const item = parsearLineaVineta(pieza)
      if (item) {
        items.push(item)
        continue
      }
      // Sin partir, se reporta la línea original (lo que de verdad se
      // leyó); partida, la pieza que falló, para no esconderla.
      const reporte = piezas.length === 1 ? lineaOriginal : pieza
      if (esLineaUtilParaRevision(reporte)) lineasNoReconocidas.push(reporte)
    }
  }

  return items.length > 0 ? { items, lineasNoReconocidas } : null
}

// El OCR a veces junta dos filas en una sola línea (se pierde el salto
// entre renglones): la segunda fila desaparecía sin dejar rastro porque
// el regex de fila se quedaba con la primera y el resto se cortaba como
// si fuera el precio. Si una línea trae dos inicios de fila (código +
// cantidad + unidad) y la primera parte termina en un precio (el
// importe de la primera fila), se parte en dos antes del segundo inicio
// para que ambas se lean. La guarda del precio evita partir
// descripciones que traen números: sin importe al final, no se parte.
const INICIO_FILA = new RegExp(
  `(\\d{3,8})\\s+(\\d+(?:[.,:]\\d{1,3})?)\\s+((?:${UNIDADES})[.,]?\\s+)`,
  'gi',
)
const TERMINA_EN_PRECIO = /\d+[.,]\d{2,3}\s*$/

function partirLineaDoble(linea: string): string[] {
  const inicios = [...linea.matchAll(INICIO_FILA)]
  if (inicios.length < 2) return [linea]
  // matchAll siempre pone index en cada coincidencia.
  const corte = inicios[1].index as number
  const primera = linea.slice(0, corte).trim()
  if (!TERMINA_EN_PRECIO.test(primera)) return [linea]
  return [primera, ...partirLineaDoble(linea.slice(corte).trim())]
}

function partirLineasDobles(lineas: string[]): string[] {
  return lineas.flatMap(partirLineaDoble)
}

// Una viñeta de carta pegada a mitad de línea (el OCR junta dos
// renglones en uno): "• 6 escobas... • 6 cepillos...". La segunda
// viñeta se tragaba dentro de la descripción de la primera sin dejar
// rastro, porque la ruta carta retornaba antes de partir líneas
// dobles y partirLineaDoble solo entiende filas de tabla (código +
// precio). Aquí el inicio es viñeta + cantidad + palabra: la "e"
// suelta también vale como viñeta, porque el OCR la lee así ("e 6
// cepillos..."). La guarda de cantidad + palabra evita partir
// descripciones que traen un número suelto sin ser un inicio.
const INICIO_VINETA_CARTA = new RegExp(
  `(?:^|\\s)([•\\-\\*·▪◦–—]|e)\\s*(${CANTIDAD_VINETA})\\s+\\S`,
  'gu',
)

export function partirLineaDobleCarta(linea: string): string[] {
  const inicios = [...linea.matchAll(INICIO_VINETA_CARTA)]
  if (inicios.length < 2) return [linea]
  // El match puede empezar con el espacio previo a la viñeta: el corte
  // es ahí y el trim deja cada pieza limpia.
  const corte = inicios[1].index as number
  return [
    linea.slice(0, corte).trim(),
    ...partirLineaDobleCarta(linea.slice(corte).trim()),
  ]
}

// Convierte el texto crudo de una requisición (texto de PDF u OCR) en artículos: intenta carta de entrega y bloques por columnas antes del parseo línea por línea, y junta las líneas no reconocidas.
// Una línea de la tabla de la requisición: código, cantidad, unidad
// y descripción ("13747 3.00 CAJAS PAPEL PARA MANOS..."). Si el
// regex casa pero la fila no es plausible, devuelve null para que
// la línea se pruebe como fila SAT.
export function parsearLineaTabla(linea: string): ItemRequisicion | null {
  const match = linea.match(FILA_REQUISICION)
  if (!match) return null
  const codigo = match[1]
  const cantidad = parseCantidad(match[2])
  const descripcionDetectada = limpiarDescripcion(match[4])
  const { unidad, descripcion } = separarUnidadAlInicio(descripcionDetectada, normalizarUnidad(match[3] ?? ''))
  const esSoloUnidad = !descripcion.includes(' ') && (UNIDADES_COMUNES as readonly string[]).includes(normalizarUnidad(descripcion))
  if (!esFilaPlausible(cantidad, descripcion) || descripcion.length < 3 || esSoloUnidad) return null
  return { codigo_pdf: codigo, cantidad, unidad, descripcion_pdf: descripcion }
}

// Una línea del SAT: cantidad, unidad, código y descripción
// ("3.00 H87 - PIEZA 13747 - PAPEL PARA MANOS...").
export function parsearLineaSat(linea: string): ItemRequisicion | null {
  const match = linea.match(FILA_SAT) || linea.match(FILA_SAT_SIN_GUIONES)
  if (!match) return null
  const cantidad = parseCantidad(match[1])
  const unidad = normalizarUnidad(match[2])
  const codigo = match[3]
  const descripcion = limpiarDescripcion(match[4])
  if (!esFilaPlausible(cantidad, descripcion) || descripcion.length < 3) return null
  return { codigo_pdf: codigo, cantidad, unidad, descripcion_pdf: descripcion }
}

export function parseRequisicion(textoCrudo: string): ResultadoParseo {
  const lineasBase = (textoCrudo || '')
    .replace(/\u00a0/g, ' ')
    .split(/\r?\n/)
    .map((linea) => linea.trim())
    .filter(Boolean)

  const carta = parsearCartaEntrega(lineasBase)
  if (carta) return carta

  const bloque = parsearBloquesColumnas(lineasBase)
  const resto = lineasBase.filter((_, indice) => !bloque.consumidas.has(indice))
  const lineas = partirLineasDobles(unirLineasPartidas(resto))

  const items: ItemRequisicion[] = [...bloque.items]
  const lineasNoReconocidas: string[] = []

  for (const linea of lineas) {
    const item = parsearLineaTabla(linea) ?? parsearLineaSat(linea)
    if (item) {
      items.push(item)
      continue
    }

    if (esLineaUtilParaRevision(linea)) lineasNoReconocidas.push(linea)
  }

  return { items, lineasNoReconocidas }
}