'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { eliminarYRevalidar } from '../accionesComunes'
import { normalizarUnidad } from '@/utils/unidades'
import { generarNuevoSku } from '@/utils/supabase/server' // NUEVO IMPORT

type ClienteSupabase = Awaited<ReturnType<typeof createClient>>

// Registra un movimiento de inventario sin romper la operación que
// lo originó: si el registro falla (p. ej. el CHECK aún no acepta
// el tipo), solo se anota el error. El stock ya quedó actualizado.
async function registrarMovimientoInventario(
  supabase: ClienteSupabase,
  movimiento: {
    producto_id: string
    tipo_movimiento: string
    cantidad: number
    motivo: string
    usuario_id: string | null
  },
): Promise<void> {
  const { error } = await supabase
    .from('movimientos_inventario')
    .insert(movimiento)
  if (error) {
    console.error('No se pudo registrar el movimiento:', error)
  }
}

export async function crearProducto(formData: FormData) {
  const supabase = await createClient()

  // Quitamos la lectura del SKU del formulario
  const nombre = formData.get('nombre') as string
  const categoria_id = formData.get('categoria_id') as string
  const unidad_medida = normalizarUnidad(formData.get('unidad_medida') as string) || null
  // Sin precio_unitario a propósito: el precio lo manda el proveedor
  // (producto_proveedores) y en Inventario solo se duplicaba. La
  // columna sigue en la base de datos; aquí ya no se escribe.
  const stock_actual = parseFloat(formData.get('stock_actual') as string) || 0
  const stock_minimo = parseFloat(formData.get('stock_minimo') as string) || 0

  // GENERAMOS EL SKU AUTOMÁTICAMENTE (ARTXXXX)
  const sku = await generarNuevoSku(supabase)

  const { data: creado, error } = await supabase.from('productos').insert({
    sku, // Usamos el SKU generado
    nombre, 
    categoria_id: categoria_id || null, 
    unidad_medida, 
    stock_actual, 
    stock_minimo
  }).select('id').single()

  if (error) {
    if (error.code === '23505') return { error: 'Ya existe un producto con este SKU.' }
    return { error: error.message }
  }

  // Stock inicial (doble inventario, Alex 2026-12-01): antes el stock
  // aparecía sin ningún movimiento y el historial ya no cuadraba. Se
  // registra una ENTRADA; si el registro falla, el producto ya quedó
  // creado y solo se anota el error.
  if (stock_actual > 0 && creado?.id) {
    const { data: { user } } = await supabase.auth.getUser()
    await registrarMovimientoInventario(supabase, {
      producto_id: creado.id,
      tipo_movimiento: 'ENTRADA',
      cantidad: stock_actual,
      motivo: 'Stock inicial al crear el producto',
      usuario_id: user?.id ?? null,
    })
  }

  revalidatePath('/inventario')
  return { success: true }
}

export async function actualizarProducto(id: string, formData: FormData) {
  const supabase = await createClient()

  // Quitamos también la lectura del SKU
  const nombre = formData.get('nombre') as string
  const categoria_id = formData.get('categoria_id') as string
  const unidad_medida = normalizarUnidad(formData.get('unidad_medida') as string) || null
  // Sin precio_unitario: ver crearProducto.
  const stock_actual = parseFloat(formData.get('stock_actual') as string) || 0
  const stock_minimo = parseFloat(formData.get('stock_minimo') as string) || 0

  // Stock anterior para el movimiento de ajuste (ver abajo).
  const { data: actual } = await supabase
    .from('productos')
    .select('stock_actual')
    .eq('id', id)
    .single()
  const stockAnterior = Number(actual?.stock_actual) || 0

  // EL SKU YA NO SE ACTUALIZA (es inmutable)
  const { error } = await supabase.from('productos').update({
    nombre, 
    categoria_id: categoria_id || null, 
    unidad_medida, 
    stock_actual, 
    stock_minimo
  }).eq('id', id)

  if (error) {
    return { error: error.message }
  }

  // Ajuste manual (doble inventario, Alex 2026-12-01): antes el stock
  // se sobrescribía sin dejar rastro y el historial ya no cuadraba.
  // Se registra un movimiento AJUSTE con el antes/después; si el
  // registro falla (p. ej. el CHECK aún no acepta AJUSTE), la edición
  // ya quedó y solo se anota el error: no se revierte el cambio.
  if (stock_actual !== stockAnterior) {
    const { data: { user } } = await supabase.auth.getUser()
    await registrarMovimientoInventario(supabase, {
      producto_id: id,
      tipo_movimiento: 'AJUSTE',
      cantidad: Math.abs(stock_actual - stockAnterior),
      motivo: `Ajuste manual de inventario: ${stockAnterior} → ${stock_actual}`,
      usuario_id: user?.id ?? null,
    })
  }

  revalidatePath('/inventario')
  return { success: true }
}

// Datos del borrado de producto (Fase 2): tabla, mensaje de
// dependencias y ruta a revalidar. El flujo vive una sola vez en
// `eliminarYRevalidar` (accionesComunes).
const OPCIONES_ELIMINAR_PRODUCTO = {
  tabla: 'productos',
  mensajeSiTieneDependencias:
    'No se puede eliminar porque este producto ya está en una o más requisiciones.',
  ruta: '/inventario',
}

export async function eliminarProducto(id: string) {
  return eliminarYRevalidar({ ...OPCIONES_ELIMINAR_PRODUCTO, id })
}