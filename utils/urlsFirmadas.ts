import type { SupabaseClient } from '@supabase/supabase-js'

// URL firmadas del bucket privado de facturas (Fase 2, 2026-12-04,
// Regla 6): `obtenerUrlPDF` (120 s) y `obtenerUrlParaOCR` (300 s)
// eran idénticas salvo los segundos y el mensaje (1.00 en el
// dryer). El flujo compartido vive aquí, testeable con un cliente
// falso; los wrappers en `ordenes/actions.ts` quedan de 1 línea.
// Los segundos tienen nombre: 120 s para ver un archivo, 300 s
// para que el OCR lo descargue y lo procese.
export const URL_VER_SEGUNDOS = 120
export const URL_OCR_SEGUNDOS = 300

export async function crearUrlFirmadaPdf(
  supabase: SupabaseClient,
  pdfPath: string,
  segundos: number,
  mensajeError: string,
): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('No autorizado')

  const { data, error } = await supabase.storage
    .from('pdf-facturas')
    .createSignedUrl(pdfPath, segundos)
  if (error || !data) throw new Error(mensajeError)

  return data.signedUrl
}
