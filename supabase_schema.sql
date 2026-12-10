-- ==============================================================================
-- DULCE SAMANTHA - Esquema Completo de Base de Datos (Supabase / PostgreSQL)
-- ==============================================================================
-- Instrucciones:
-- 1. Abre tu proyecto en Supabase -> SQL Editor -> New Query.
-- 2. Copia y pega TODO este archivo y presiona "Run".
-- 3. Crea los usuarios autorizados (Elvia y familiares) en:
--    Authentication -> Users -> Add user -> Create new user.
--    (Desactiva "Allow new users to sign up" en Auth -> Providers -> Email
--     para evitar registros públicos).
-- ==============================================================================

-- Extensiones útiles
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. TABLA: configuracion_tasas (Tasas del día: BCV USD, BCV EUR, Referencia)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.configuracion_tasas (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  tasa_bcv_usd NUMERIC(14, 4) NOT NULL DEFAULT 60.0000,
  tasa_bcv_eur NUMERIC(14, 4) NOT NULL DEFAULT 65.0000,
  tasa_referencia NUMERIC(14, 4) NOT NULL DEFAULT 60.0000,
  tasa_activa TEXT NOT NULL DEFAULT 'bcv_usd' CHECK (tasa_activa IN ('bcv_usd', 'bcv_eur', 'referencia')),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fuente TEXT DEFAULT 'Manual'
);

INSERT INTO public.configuracion_tasas (id, tasa_bcv_usd, tasa_bcv_eur, tasa_referencia, tasa_activa, fuente)
VALUES (1, 60.00, 65.00, 60.00, 'bcv_usd', 'Inicial')
ON CONFLICT (id) DO NOTHING;

-- ==============================================================================
-- 2. TABLA: clientes
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.clientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  telefono TEXT NOT NULL DEFAULT '',
  direccion TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clientes_nombre ON public.clientes (nombre);

-- ==============================================================================
-- 3. TABLA: ingredientes (Insumos y materiales sin inventario estricto)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.ingredientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  unidad TEXT NOT NULL DEFAULT 'g' CHECK (unidad IN ('g', 'kg', 'ml', 'l', 'unidad')),
  presentacion_cantidad NUMERIC(12, 3) NOT NULL DEFAULT 1000 CHECK (presentacion_cantidad > 0),
  precio_usd NUMERIC(12, 4) NOT NULL DEFAULT 0 CHECK (precio_usd >= 0),
  precio_original NUMERIC(14, 4) NOT NULL DEFAULT 0,
  moneda_original TEXT NOT NULL DEFAULT 'USD' CHECK (moneda_original IN ('USD', 'BS')),
  tasa_cambio NUMERIC(14, 4) NOT NULL DEFAULT 1 CHECK (tasa_cambio > 0),
  notas TEXT DEFAULT '',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ingredientes_nombre ON public.ingredientes (nombre);

-- ==============================================================================
-- 4. TABLA: recetas (Catálogo de tortas y postres con costos indirectos y margen)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.recetas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  porciones TEXT DEFAULT '1 torta',
  tipo_costo_indirecto TEXT NOT NULL DEFAULT 'porcentaje' CHECK (tipo_costo_indirecto IN ('porcentaje', 'fijo')),
  costo_indirecto_valor NUMERIC(12, 4) NOT NULL DEFAULT 15 CHECK (costo_indirecto_valor >= 0),
  costo_empaque_usd NUMERIC(12, 4) NOT NULL DEFAULT 0 CHECK (costo_empaque_usd >= 0),
  margen_ganancia_pct NUMERIC(8, 2) NOT NULL DEFAULT 70 CHECK (margen_ganancia_pct >= 0),
  precio_venta_manual_usd NUMERIC(12, 2),
  usar_precio_manual BOOLEAN NOT NULL DEFAULT FALSE,
  activa BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recetas_nombre ON public.recetas (nombre);

-- ==============================================================================
-- 5. TABLA: receta_ingredientes (Relación N:M entre recetas e ingredientes)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.receta_ingredientes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receta_id UUID NOT NULL REFERENCES public.recetas(id) ON DELETE CASCADE,
  ingrediente_id UUID NOT NULL REFERENCES public.ingredientes(id) ON DELETE RESTRICT,
  cantidad NUMERIC(12, 3) NOT NULL CHECK (cantidad > 0),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (receta_id, ingrediente_id)
);

CREATE INDEX IF NOT EXISTS idx_receta_ing_receta ON public.receta_ingredientes (receta_id);
CREATE INDEX IF NOT EXISTS idx_receta_ing_ingrediente ON public.receta_ingredientes (ingrediente_id);

-- ==============================================================================
-- 6. TABLA: encargos (Pedidos por encargo con foto de referencia y tasa histórica)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.encargos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_encargo SERIAL,
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE RESTRICT,
  fecha_entrega DATE NOT NULL,
  hora_entrega TEXT NOT NULL DEFAULT '14:00',
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (
    estado IN ('pendiente', 'en_preparacion', 'listo', 'entregado', 'cancelado')
  ),
  detalles TEXT DEFAULT '',
  foto_referencia_url TEXT DEFAULT '',
  total_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_usd >= 0),
  total_original NUMERIC(14, 2) NOT NULL DEFAULT 0,
  moneda_original TEXT NOT NULL DEFAULT 'USD' CHECK (moneda_original IN ('USD', 'BS')),
  tasa_cambio NUMERIC(14, 4) NOT NULL DEFAULT 1 CHECK (tasa_cambio > 0),
  tipo_tasa TEXT NOT NULL DEFAULT 'bcv_usd',
  costo_estimado_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (costo_estimado_usd >= 0),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_encargos_fecha ON public.encargos (fecha_entrega);
CREATE INDEX IF NOT EXISTS idx_encargos_estado ON public.encargos (estado);
CREATE INDEX IF NOT EXISTS idx_encargos_cliente ON public.encargos (cliente_id);

-- ==============================================================================
-- 7. TABLA: encargo_items (Productos/tortas dentro de un encargo)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.encargo_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  encargo_id UUID NOT NULL REFERENCES public.encargos(id) ON DELETE CASCADE,
  receta_id UUID REFERENCES public.recetas(id) ON DELETE SET NULL,
  nombre_producto TEXT NOT NULL,
  cantidad NUMERIC(10, 2) NOT NULL DEFAULT 1 CHECK (cantidad > 0),
  escala NUMERIC(8, 2) NOT NULL DEFAULT 1 CHECK (escala > 0),
  precio_unitario_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (precio_unitario_usd >= 0),
  costo_unitario_usd NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (costo_unitario_usd >= 0),
  notas_item TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_encargo_items_encargo ON public.encargo_items (encargo_id);

-- ==============================================================================
-- 8. TABLA: pagos_encargo (Abonos y pagos parciales con tasa histórica exacta)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.pagos_encargo (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  encargo_id UUID NOT NULL REFERENCES public.encargos(id) ON DELETE CASCADE,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  monto_usd NUMERIC(12, 2) NOT NULL CHECK (monto_usd > 0),
  monto_original NUMERIC(14, 2) NOT NULL CHECK (monto_original > 0),
  moneda_original TEXT NOT NULL DEFAULT 'USD' CHECK (moneda_original IN ('USD', 'BS')),
  tasa_cambio NUMERIC(14, 4) NOT NULL CHECK (tasa_cambio > 0),
  tipo_tasa TEXT NOT NULL DEFAULT 'bcv_usd',
  metodo_pago TEXT NOT NULL DEFAULT 'Pago Móvil' CHECK (
    metodo_pago IN ('Pago Móvil', 'Efectivo $', 'Efectivo Bs', 'Transferencia', 'Zelle/Otro')
  ),
  referencia TEXT DEFAULT '',
  notas TEXT DEFAULT '',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pagos_encargo_encargo ON public.pagos_encargo (encargo_id);
CREATE INDEX IF NOT EXISTS idx_pagos_encargo_fecha ON public.pagos_encargo (fecha);

-- ==============================================================================
-- 9. TABLA: gastos (Control práctico de gastos y compras multimoneda)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.gastos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  categoria TEXT NOT NULL DEFAULT 'Ingredientes' CHECK (
    categoria IN ('Ingredientes', 'Empaques', 'Gas/Servicios', 'Delivery/Transporte', 'Otros')
  ),
  descripcion TEXT NOT NULL,
  monto_usd NUMERIC(12, 2) NOT NULL CHECK (monto_usd > 0),
  monto_original NUMERIC(14, 2) NOT NULL CHECK (monto_original > 0),
  moneda_original TEXT NOT NULL DEFAULT 'USD' CHECK (moneda_original IN ('USD', 'BS')),
  tasa_cambio NUMERIC(14, 4) NOT NULL CHECK (tasa_cambio > 0),
  tipo_tasa TEXT NOT NULL DEFAULT 'bcv_usd',
  metodo_pago TEXT NOT NULL DEFAULT 'Pago Móvil' CHECK (
    metodo_pago IN ('Pago Móvil', 'Efectivo $', 'Efectivo Bs', 'Transferencia', 'Zelle/Otro')
  ),
  notas TEXT DEFAULT '',
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gastos_fecha ON public.gastos (fecha);
CREATE INDEX IF NOT EXISTS idx_gastos_categoria ON public.gastos (categoria);

-- ==============================================================================
-- 10. TABLA: videotutoriales (Centro de ayuda familiar con links YouTube/Drive)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.videotutoriales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titulo TEXT NOT NULL,
  descripcion TEXT DEFAULT '',
  url TEXT NOT NULL,
  categoria TEXT DEFAULT 'General',
  orden INTEGER NOT NULL DEFAULT 0,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 11. TRIGGERS DE ACTUALIZACIÓN AUTOMÁTICA (actualizado_en)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.set_actualizado_en()
RETURNS TRIGGER AS $$
BEGIN
  NEW.actualizado_en = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_clientes_updated ON public.clientes;
CREATE TRIGGER trg_clientes_updated
BEFORE UPDATE ON public.clientes
FOR EACH ROW EXECUTE FUNCTION public.set_actualizado_en();

DROP TRIGGER IF EXISTS trg_ingredientes_updated ON public.ingredientes;
CREATE TRIGGER trg_ingredientes_updated
BEFORE UPDATE ON public.ingredientes
FOR EACH ROW EXECUTE FUNCTION public.set_actualizado_en();

DROP TRIGGER IF EXISTS trg_recetas_updated ON public.recetas;
CREATE TRIGGER trg_recetas_updated
BEFORE UPDATE ON public.recetas
FOR EACH ROW EXECUTE FUNCTION public.set_actualizado_en();

DROP TRIGGER IF EXISTS trg_encargos_updated ON public.encargos;
CREATE TRIGGER trg_encargos_updated
BEFORE UPDATE ON public.encargos
FOR EACH ROW EXECUTE FUNCTION public.set_actualizado_en();

-- ==============================================================================
-- 12. SEGURIDAD: ROW LEVEL SECURITY (RLS) - SOLO USUARIOS AUTENTICADOS
-- ==============================================================================
ALTER TABLE public.configuracion_tasas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recetas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receta_ingredientes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encargos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.encargo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos_encargo ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gastos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.videotutoriales ENABLE ROW LEVEL SECURITY;

-- Políticas limpias para que la dueña y familiares autorizados compartan los datos
DO $$
DECLARE
  tbl TEXT;
  tablas TEXT[] := ARRAY[
    'configuracion_tasas',
    'clientes',
    'ingredientes',
    'recetas',
    'receta_ingredientes',
    'encargos',
    'encargo_items',
    'pagos_encargo',
    'gastos',
    'videotutoriales'
  ];
BEGIN
  FOREACH tbl IN ARRAY tablas LOOP
    EXECUTE format('DROP POLICY IF EXISTS "Acceso autenticado %s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "Acceso autenticado %s" ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true);',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ==============================================================================
-- 13. SUPABASE STORAGE: BUCKET PARA FOTOS DE REFERENCIA DE TORTAS
-- ==============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('referencias-pedidos', 'referencias-pedidos', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Ver fotos referencia" ON storage.objects;
CREATE POLICY "Ver fotos referencia"
ON storage.objects FOR SELECT
USING (bucket_id = 'referencias-pedidos');

DROP POLICY IF EXISTS "Subir fotos referencia autenticados" ON storage.objects;
CREATE POLICY "Subir fotos referencia autenticados"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'referencias-pedidos');

DROP POLICY IF EXISTS "Actualizar fotos referencia autenticados" ON storage.objects;
CREATE POLICY "Actualizar fotos referencia autenticados"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'referencias-pedidos')
WITH CHECK (bucket_id = 'referencias-pedidos');

DROP POLICY IF EXISTS "Eliminar fotos referencia autenticados" ON storage.objects;
CREATE POLICY "Eliminar fotos referencia autenticados"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'referencias-pedidos');

-- ==============================================================================
-- 14. BASE FIJA DE INGREDIENTES ESENCIALES (SE CARGA SOLO SI LA TABLA ESTÁ VACÍA)
--     Sin clientes falsos ni encargos ficticios: solo insumos base con precio
--     estimado para que Elvia solo tenga que actualizar precios si suben o bajan.
-- ==============================================================================
INSERT INTO public.ingredientes (nombre, unidad, presentacion_cantidad, precio_usd, precio_original, moneda_original, tasa_cambio, notas)
SELECT * FROM (VALUES
  ('Harina de trigo leudante', 'g', 1000, 1.50, 1.50, 'USD', 65, 'Paquete 1 kg (precio estimado)'),
  ('Harina de trigo todo uso', 'g', 1000, 1.40, 1.40, 'USD', 65, 'Paquete 1 kg (precio estimado)'),
  ('Azúcar refinada', 'g', 1000, 1.40, 1.40, 'USD', 65, 'Paquete 1 kg (precio estimado)'),
  ('Azúcar pulverizada (Nevazúcar)', 'g', 500, 1.60, 1.60, 'USD', 65, 'Para merengues y buttercream'),
  ('Huevos (cartón 30 und)', 'unidad', 30, 5.50, 5.50, 'USD', 65, 'Cartón de 30 huevos'),
  ('Mantequilla / Margarina repostería', 'g', 500, 2.40, 2.40, 'USD', 65, 'Envase 500 g'),
  ('Aceite vegetal', 'ml', 1000, 2.30, 2.30, 'USD', 65, 'Botella 1 litro'),
  ('Leche líquida completa', 'ml', 1000, 1.80, 1.80, 'USD', 65, 'Cartón 1 litro'),
  ('Leche en polvo', 'g', 1000, 7.50, 7.50, 'USD', 65, 'Bolsa 1 kg'),
  ('Leche condensada', 'g', 395, 2.20, 2.20, 'USD', 65, 'Lata 395 g'),
  ('Queso blanco rallado / duro', 'g', 1000, 6.50, 6.50, 'USD', 65, 'Especial para torta con quesito'),
  ('Queso crema', 'g', 250, 2.80, 2.80, 'USD', 65, 'Tarrina 250 g'),
  ('Cacao en polvo oscuro', 'g', 250, 3.20, 3.20, 'USD', 65, 'Para tortas de chocolate'),
  ('Chocolate cobertura / gotas', 'g', 500, 4.50, 4.50, 'USD', 65, 'Para ganache y drips'),
  ('Arequipe / Dulce de leche', 'g', 500, 3.00, 3.00, 'USD', 65, 'Para rellenos'),
  ('Crema de leche / Chantilly', 'ml', 1000, 4.80, 4.80, 'USD', 65, 'Envase 1 litro'),
  ('Esencia de vainilla', 'ml', 250, 2.00, 2.00, 'USD', 65, 'Frasco 250 ml'),
  ('Polvo de hornear', 'g', 100, 1.20, 1.20, 'USD', 65, 'Envase 100 g'),
  ('Caja para torta con ventana', 'unidad', 1, 1.20, 1.20, 'USD', 65, 'Empaque individual'),
  ('Base / disco dorado para torta', 'unidad', 1, 0.65, 0.65, 'USD', 65, 'Base firme')
) AS v(nombre, unidad, presentacion_cantidad, precio_usd, precio_original, moneda_original, tasa_cambio, notas)
WHERE NOT EXISTS (SELECT 1 FROM public.ingredientes LIMIT 1);
