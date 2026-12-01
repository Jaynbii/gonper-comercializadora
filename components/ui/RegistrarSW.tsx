// Registra el service worker de Gonper al cargar la app (Alex,
// 2026-11-30): sin registro, Chrome no ofrece «Instalar app» aunque
// existan el manifiesto y public/sw.js. Si el registro falla (navegador
// sin soporte, modo incógnito), no se muestra nada: la app sigue
// funcionando en el navegador.
'use client'

import { useEffect } from 'react'

export default function RegistrarSW(): null {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {})
    }
  }, [])
  return null
}
