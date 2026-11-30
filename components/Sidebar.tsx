'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { IconoNav, type SeccionNav } from './ui/IconosNav'

const MENU: {
  name: string
  corto?: string
  path: string
  seccion: SeccionNav
}[] = [
  { name: 'Inicio', path: '/', seccion: 'inicio' },
  { name: 'Inventario', path: '/inventario', seccion: 'inventario' },
  // En la barra inferior de móvil cada celda mide ~60px a 360px de
  // ancho: "Requisiciones" (13 letras, sin corte) se salía de su celda
  // y se montaba sobre la siguiente. En móvil se usa el nombre corto.
  { name: 'Requisiciones', corto: 'Requis.', path: '/ordenes', seccion: 'requisiciones' },
  { name: 'Compras', path: '/compras', seccion: 'compras' },
  { name: 'Proveedores', path: '/proveedores', seccion: 'proveedores' },
  { name: 'Clientes', path: '/clientes', seccion: 'clientes' },
]

import Image from 'next/image'

export default function Sidebar() {
  const pathname = usePathname()

  const esActivo = (path: string) =>
    path === '/' ? pathname === '/' : pathname.startsWith(path)

  return (
    <>
      <aside className="hidden w-59 shrink-0 flex-col border-r border-gonper-border bg-gonper-surface md:flex">
        <div className="flex h-16 shrink-0 items-center gap-2 border-b border-gonper-border px-5">
          <Image
            src="/logo-gonper.png"
            alt="Gonper Comercializadora"
            width={120}
            height={44}
            className="h-11 w-auto"
          />
        </div>

        <nav className="flex-1 overflow-y-auto p-2">
          {MENU.map((item) => {
            const activo = esActivo(item.path)

            return (
              <Link
                key={item.path}
                href={item.path}
                transitionTypes={['nav-section']}
                aria-current={activo ? 'page' : undefined}
                className={`relative flex items-center gap-3 rounded-md px-3 py-2.5 text-[13px] font-medium transition-colors duration-120 ${
                  activo
                    ? 'bg-gonper-primary/10 text-gonper-text'
                    : 'text-gonper-muted hover:bg-gonper-hover hover:text-gonper-text'
                }`}
              >
                {activo && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-gonper-primary"
                  />
                )}
                <IconoNav
                  seccion={item.seccion}
                  className={`h-4.25 w-4.25 ${
                    activo ? 'text-gonper-text' : 'text-gonper-muted'
                  }`}
                  strokeWidth={activo ? 2 : 1.75}
                  activo={activo}
                />
                {item.name}
              </Link>
            )
          })}
        </nav>

        <div className="border-t border-gonper-border px-5 py-4">
          <p className="text-[11px] leading-relaxed text-gonper-muted">
            Comercializadora
            <br />
            Sistema interno
          </p>
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-gonper-border bg-gonper-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        <div className="grid h-16.5 grid-cols-6">
          {MENU.map((item) => {
            const activo = esActivo(item.path)

            return (
              <Link
                key={item.path}
                href={item.path}
                transitionTypes={['nav-section']}
                aria-current={activo ? 'page' : undefined}
                aria-label={item.name}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 transition-colors duration-120 ${
                  activo ? 'text-gonper-text' : 'text-gonper-muted'
                }`}
              >
                <span
                  className={`grid h-6 w-9 place-items-center rounded-full transition-colors duration-120 ${
                    activo ? 'bg-gonper-primary text-gonper-on-primary' : ''
                  }`}
                >
                  <IconoNav
                    seccion={item.seccion}
                    className="h-4.25 w-4.25"
                    strokeWidth={activo ? 2.1 : 1.75}
                    activo={activo}
                  />
                </span>
                <span
                  className={`whitespace-nowrap text-[9.5px] leading-none tracking-[-0.01em] ${
                    activo ? 'font-semibold' : 'font-medium'
                  }`}
                >
                  {item.corto ?? item.name}
                </span>
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
