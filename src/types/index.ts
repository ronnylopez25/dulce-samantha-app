export type Moneda = 'USD' | 'BS';

export type TipoTasa = 'bcv_usd' | 'bcv_eur' | 'referencia';

export type MetodoPago =
  | 'Pago Móvil'
  | 'Efectivo $'
  | 'Efectivo Bs'
  | 'Transferencia'
  | 'Zelle/Otro';

export type EstadoEncargo =
  | 'pendiente'
  | 'en_preparacion'
  | 'listo'
  | 'entregado'
  | 'cancelado';

export type CategoriaGasto =
  | 'Ingredientes'
  | 'Empaques'
  | 'Gas/Servicios'
  | 'Delivery/Transporte'
  | 'Otros';

export type UnidadMedida = 'g' | 'kg' | 'ml' | 'l' | 'unidad';

export type NavTab =
  | 'dashboard'
  | 'encargos'
  | 'recetas'
  | 'gastos'
  | 'clientes'
  | 'reportes'
  | 'ayuda';

export interface ConfiguracionTasas {
  id: number;
  tasa_bcv_usd: number;
  tasa_bcv_eur: number;
  tasa_referencia: number;
  tasa_activa: TipoTasa;
  actualizado_en: string;
  fuente: string;
}

export interface Cliente {
  id: string;
  nombre: string;
  telefono: string;
  direccion: string;
  notas: string;
  creado_en: string;
  actualizado_en?: string;
}

export interface Ingrediente {
  id: string;
  nombre: string;
  unidad: UnidadMedida;
  presentacion_cantidad: number;
  precio_usd: number;
  precio_original: number;
  moneda_original: Moneda;
  tasa_cambio: number;
  notas: string;
  creado_en?: string;
  actualizado_en?: string;
}

export interface RecetaIngrediente {
  id?: string;
  receta_id?: string;
  ingrediente_id: string;
  cantidad: number;
}

export interface Receta {
  id: string;
  nombre: string;
  descripcion: string;
  porciones: string;
  tipo_costo_indirecto: 'porcentaje' | 'fijo';
  costo_indirecto_valor: number;
  costo_empaque_usd: number;
  margen_ganancia_pct: number;
  precio_venta_manual_usd: number | null;
  usar_precio_manual: boolean;
  activa: boolean;
  ingredientes: RecetaIngrediente[];
  creado_en?: string;
  actualizado_en?: string;
}

export interface EncargoItem {
  id?: string;
  encargo_id?: string;
  receta_id: string | null;
  nombre_producto: string;
  cantidad: number;
  escala: number;
  precio_unitario_usd: number;
  costo_unitario_usd: number;
  notas_item: string;
}

export interface PagoEncargo {
  id: string;
  encargo_id: string;
  fecha: string;
  monto_usd: number;
  monto_original: number;
  moneda_original: Moneda;
  tasa_cambio: number;
  tipo_tasa: TipoTasa | string;
  metodo_pago: MetodoPago;
  referencia: string;
  notas: string;
  creado_en?: string;
}

export interface Encargo {
  id: string;
  numero_encargo: number;
  cliente_id: string;
  fecha_entrega: string; // YYYY-MM-DD
  hora_entrega: string;  // HH:mm
  estado: EstadoEncargo;
  detalles: string;
  foto_referencia_url: string;
  total_usd: number;
  total_original: number;
  moneda_original: Moneda;
  tasa_cambio: number;
  tipo_tasa: TipoTasa | string;
  costo_estimado_usd: number;
  items: EncargoItem[];
  pagos: PagoEncargo[];
  creado_en: string;
  actualizado_en?: string;
}

export interface Gasto {
  id: string;
  fecha: string;
  categoria: CategoriaGasto;
  descripcion: string;
  monto_usd: number;
  monto_original: number;
  moneda_original: Moneda;
  tasa_cambio: number;
  tipo_tasa: TipoTasa | string;
  metodo_pago: MetodoPago;
  notas: string;
  creado_en?: string;
}

export interface Videotutorial {
  id: string;
  titulo: string;
  descripcion: string;
  url: string;
  categoria: string;
  orden: number;
  creado_en?: string;
}

export const METODOS_PAGO: MetodoPago[] = [
  'Pago Móvil',
  'Efectivo $',
  'Efectivo Bs',
  'Transferencia',
  'Zelle/Otro',
];

export const CATEGORIAS_GASTO: CategoriaGasto[] = [
  'Ingredientes',
  'Empaques',
  'Gas/Servicios',
  'Delivery/Transporte',
  'Otros',
];

export const ESTADOS_ENCARGO: {
  value: EstadoEncargo;
  label: string;
  color: string;
  bg: string;
  border: string;
}[] = [
  {
    value: 'pendiente',
    label: 'Pendiente',
    color: 'text-amber-800',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
  },
  {
    value: 'en_preparacion',
    label: 'En preparación',
    color: 'text-pink-800',
    bg: 'bg-pink-50',
    border: 'border-pink-200',
  },
  {
    value: 'listo',
    label: 'Listo para entregar',
    color: 'text-sky-800',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
  },
  {
    value: 'entregado',
    label: 'Entregado',
    color: 'text-emerald-800',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
  },
  {
    value: 'cancelado',
    label: 'Cancelado',
    color: 'text-rose-800',
    bg: 'bg-rose-50',
    border: 'border-rose-200',
  },
];

export const UNIDADES_MEDIDA: { value: UnidadMedida; label: string }[] = [
  { value: 'g', label: 'Gramos (g)' },
  { value: 'kg', label: 'Kilogramos (kg)' },
  { value: 'ml', label: 'Mililitros (ml)' },
  { value: 'l', label: 'Litros (l)' },
  { value: 'unidad', label: 'Unidades (und)' },
];
