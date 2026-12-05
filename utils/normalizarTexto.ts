// Normaliza un texto para buscar sin importar mayúsculas ni acentos:
// "jabon" encuentra "Jabón", "ART0022" encuentra "art0022".
//
// Vive en su propio módulo (re-revisión Fase 1, 2026-12-04,
// Regla 10): es un utilitario genérico que usan Clientes,
// Proveedores, Inventario, el cotejo y las requisiciones, así que
// no pertenece a `filtroCotejo.ts` (módulo del cotejo): ningún
// dominio importa de otro solo por un helper de texto.
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}
