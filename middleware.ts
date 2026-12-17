import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/utils/supabase/middleware'
import { esRutaPublica } from '@/utils/blindajeAuth'

export async function middleware(request: NextRequest) {
  // El login (y el callback /auth) cargan sin esperar a Supabase Auth:
  // si Auth se cae, la pantalla de acceso abre igual (2026-12-17).
  if (esRutaPublica(request.nextUrl.pathname)) {
    return NextResponse.next({ request })
  }
  return await updateSession(request)
}

export const config = {
  matcher: [
    /*
     * Coincidir con todas las rutas de solicitud excepto las que comienzan con:
     * - _next/static (archivos estáticos)
     * - _next/image (archivos de optimización de imágenes)
     * - favicon.ico (archivo favicon)
     * - archivos de imágenes (svg, png, jpg, etc)
     * - manifest.webmanifest y sw.js (PWA: Chrome los pide SIN sesión
     *   para instalar la app; si caen aquí responden 307 a /login y la
     *   instalación no se ofrece)
     */
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}