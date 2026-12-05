-- Método con el que se leyó el archivo de la requisición ('ia' | 'ocr').
-- Hoy solo vive en el estado del modal y se pierde al cerrar, así que
-- después no se puede saber con qué motor se leyó cada requisición.
-- Con esta columna el diagnóstico de lecturas incompletas se podrá
-- hacer desde la BD.
-- NO APLICADA: la corre Alex en el SQL Editor de Supabase. El cableado
-- de la escritura (ProcesarPdfButton guarda metodoLectura al confirmar)
-- se hace DESPUÉS de correrla: el preview comparte la BD de producción
-- y escribir a una columna inexistente lo rompería.
-- IF NOT EXISTS + CHECK: idempotente, no falla si ya existe.
ALTER TABLE public.ordenes ADD COLUMN IF NOT EXISTS metodo_lectura text
  CHECK (metodo_lectura IS NULL OR metodo_lectura IN ('ia', 'ocr'));
