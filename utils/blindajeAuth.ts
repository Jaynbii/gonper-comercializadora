// Blindaje del middleware contra caídas de Supabase Auth (Alex,
// 2026-12-17). Ese día producción dio 504 MIDDLEWARE_INVOCATION_TIMEOUT
// porque el middleware esperaba la respuesta de Auth sin límite en cada
// petición, incluso para abrir el login. Aquí vive la decisión pura:
// cuánto esperar, qué rutas no esperan y qué cuenta como falla de Auth.
// El middleware (utils/supabase/middleware.ts) solo la aplica.

// Tope de espera a Auth: si tarda más, se trata como caído y se manda
// al login con aviso, en vez de dejar que Vercel corte con 504.
export const LIMITE_ESPERA_AUTH_MS = 3000

// Aviso que el login ya sabe mostrar vía ?message= (app/login/page.tsx).
export const MENSAJE_AUTH_SIN_RESPUESTA =
  'El servicio de acceso no respondió. Espera unos segundos e inténtalo de nuevo.'

// Rutas que cargan sin preguntarle a Supabase: el login debe abrir
// aunque Auth esté caído, y /auth es el callback de sesión.
export function esRutaPublica(pathname: string): boolean {
  return pathname.startsWith('/login') || pathname.startsWith('/auth')
}

export type ResultadoEspera<T> =
  | { estado: 'ok'; valor: T }
  | { estado: 'sin-respuesta' }

// Espera una operación con límite: si no resuelve a tiempo o truena,
// regresa 'sin-respuesta' en vez de colgar la petición.
export function esperarConLimite<T>(
  operacion: Promise<T>,
  limiteMs: number
): Promise<ResultadoEspera<T>> {
  return new Promise((resolve) => {
    const temporizador = setTimeout(
      () => resolve({ estado: 'sin-respuesta' }),
      limiteMs
    )
    operacion.then(
      (valor) => {
        clearTimeout(temporizador)
        resolve({ estado: 'ok', valor })
      },
      () => {
        clearTimeout(temporizador)
        resolve({ estado: 'sin-respuesta' })
      }
    )
  })
}

type ErrorAuth = { name?: string; status?: number } | null | undefined

// Distingue "no hay sesión" (ir al login normal, sin aviso) de "Auth
// está caído" (aviso de reintentar): sin sesión y credenciales
// inválidas son 4xx; la caída es error de red o 5xx.
export function authFallo(error: ErrorAuth): boolean {
  if (!error) return false
  if (error.name === 'AuthSessionMissingError') return false
  if (error.name?.includes('Fetch')) return true
  return (error.status ?? 0) >= 500
}

export type DestinoSesion = 'pasar' | 'login' | 'login-con-aviso'

// Qué hace el middleware con el resultado de Auth en una ruta
// protegida. Fail closed: solo pasa con sesión verificada; Auth
// colgado o caído manda al login con aviso de reintentar.
export function decidirDestino(
  resultado: ResultadoEspera<{ hayUsuario: boolean; error: ErrorAuth }>
): DestinoSesion {
  if (resultado.estado === 'sin-respuesta') return 'login-con-aviso'
  if (resultado.valor.hayUsuario) return 'pasar'
  return authFallo(resultado.valor.error) ? 'login-con-aviso' : 'login'
}
