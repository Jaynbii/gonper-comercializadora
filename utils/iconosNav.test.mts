import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Iconos E (Alex, 2026-11-30): dos tonos — contorno oscuro + detalle en
// aqua. lucide no hace dos tonos, así que los iconos se describen como
// DATOS en components/ui/IconosNav.tsx (un solo componente IconoNav los
// dibuja) y la barra los usa desde components/Sidebar.tsx. El detalle usa
// el acento de la paleta (text-gonper-primary); cuando el ítem está activo
// el detalle pasa a currentColor para que se lea sobre la píldora aqua.
const iconos = readFileSync(
  new URL('../components/ui/IconosNav.tsx', import.meta.url),
  'utf8',
)
const sidebar = readFileSync(
  new URL('../components/Sidebar.tsx', import.meta.url),
  'utf8',
)

test('iconos: las seis secciones de la barra están definidas', () => {
  for (const seccion of [
    'inicio',
    'inventario',
    'requisiciones',
    'compras',
    'proveedores',
    'clientes',
  ]) {
    assert.ok(
      iconos.includes(`${seccion}: [`),
      `falta la sección ${seccion} en IconosNav.tsx`,
    )
  }
})

test('iconos: cada sección tiene su detalle en aqua', () => {
  const detalles = iconos.match(/detalle: true/g) ?? []
  assert.ok(
    detalles.length >= 6,
    `cada icono necesita su detalle en aqua, hay ${detalles.length}`,
  )
  assert.ok(
    iconos.includes('text-gonper-primary'),
    'el detalle debe usar el acento aqua',
  )
})

test('iconos: la barra usa IconoNav y ya no los genéricos de lucide', () => {
  assert.ok(sidebar.includes('IconoNav'), 'Sidebar debe importar IconoNav')
  assert.ok(
    sidebar.includes('seccion={item.seccion}'),
    'Sidebar debe pasar la sección a IconoNav',
  )
  for (const viejo of [
    'LayoutDashboard',
    'Package',
    'FileText',
    'ShoppingCart',
    'Factory',
    'Building2',
  ]) {
    assert.ok(!sidebar.includes(viejo), `Sidebar sigue usando ${viejo}`)
  }
})
