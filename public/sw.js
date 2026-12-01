// Service worker mínimo de Gonper (Alex, 2026-11-30): Chrome exige un
// service worker con fetch para ofrecer «Instalar app». NO cachea nada:
// cada petición va a la red tal cual, así los datos del ERP nunca se
// quedan viejos en el teléfono. Solo existe para que la app sea
// instalable. Se registra en components/ui/RegistrarSW.tsx.
self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request))
})
