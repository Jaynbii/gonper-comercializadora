-- Índices de rendimiento (Regla 13, limpieza Fase 2).
-- Ya aplicados en producción el 2026-12-04 vía SQL Editor con
-- CREATE INDEX CONCURRENTLY (sin bloquear escrituras). Este archivo
-- los versiona para que un entorno nuevo los tenga también.
-- IF NOT EXISTS: idempotente, no falla si ya existen.
CREATE INDEX IF NOT EXISTS idx_orden_items_orden_id ON public.orden_items USING btree (orden_id);
CREATE INDEX IF NOT EXISTS idx_orden_items_producto_id ON public.orden_items USING btree (producto_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_inventario_producto_id ON public.movimientos_inventario USING btree (producto_id);
CREATE INDEX IF NOT EXISTS idx_orden_compra_items_orden_compra_id ON public.orden_compra_items USING btree (orden_compra_id);
CREATE INDEX IF NOT EXISTS idx_orden_compra_items_producto_id ON public.orden_compra_items USING btree (producto_id);
CREATE INDEX IF NOT EXISTS idx_producto_proveedores_proveedor_id ON public.producto_proveedores USING btree (proveedor_id);
CREATE INDEX IF NOT EXISTS idx_producto_proveedores_producto_id ON public.producto_proveedores USING btree (producto_id);
CREATE INDEX IF NOT EXISTS idx_ordenes_estado ON public.ordenes USING btree (estado);
CREATE INDEX IF NOT EXISTS idx_productos_codigo_sat ON public.productos USING btree (codigo_sat);
