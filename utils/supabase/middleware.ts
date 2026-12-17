import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import {
  LIMITE_ESPERA_AUTH_MS,
  MENSAJE_AUTH_SIN_RESPUESTA,
  decidirDestino,
  esperarConLimite,
} from '@/utils/blindajeAuth'

// Redirige al login conservando las cookies que el refresco de sesión
// haya alcanzado a poner, para no perder un refresco válido.
function redirigirALogin(
  request: NextRequest,
  supabaseResponse: NextResponse,
  conAviso: boolean
) {
  const url = request.nextUrl.clone()
  url.pathname = '/login'
  if (conAviso) url.searchParams.set('message', MENSAJE_AUTH_SIN_RESPUESTA)
  const redirectResponse = NextResponse.redirect(url)
  supabaseResponse.cookies
    .getAll()
    .forEach((cookie) => redirectResponse.cookies.set(cookie))
  return redirectResponse
}

// Refresca la sesión de Supabase en cada petición protegida para que el login no caduque a mitad de uso; lo llama el middleware raíz (las rutas públicas ni llegan aquí).
// Blindaje (2026-12-17): la espera a Auth tiene límite; si Auth se
// cuelga o falla se cierra el paso al login con aviso, nunca 504 ni
// paso sin sesión verificada.
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refrescar la sesión, con límite: Auth caído no cuelga la petición.
  const resultado = await esperarConLimite(
    supabase.auth.getUser().then(({ data, error }) => ({
      hayUsuario: Boolean(data.user),
      error,
    })),
    LIMITE_ESPERA_AUTH_MS
  )
  const destino = decidirDestino(resultado)
  return destino === 'pasar'
    ? supabaseResponse
    : redirigirALogin(request, supabaseResponse, destino === 'login-con-aviso')
}
