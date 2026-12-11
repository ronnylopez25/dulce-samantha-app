import {
  CategoriaGasto,
  Cliente,
  ConfiguracionTasas,
  Encargo,
  Gasto,
  Ingrediente,
  MetodoPago,
  Moneda,
  NavTab,
  Receta,
  UnidadMedida,
} from '../types';
import { calcularCostoReceta, calcularResumenEncargo } from './calculations';
import {
  addDaysISO,
  formatBs,
  formatUSD,
  getMonthKey,
  getTasaActivaValor,
  getTodayISO,
  round2,
} from './format';

export interface AssistantToolCall {
  name: string;
  args: Record<string, any>;
}

export interface UndoAction {
  label: string;
  run: () => Promise<void>;
}

export interface ActionReceipt {
  title: string;
  summary: string;
  undo?: UndoAction;
  undone?: boolean;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  action?: ActionReceipt;
}

export interface BusinessContextPayload {
  hoy: string;
  manana: string;
  tasas: {
    bcv_usd: number;
    bcv_eur: number;
    referencia: number;
    activa: string;
    valor_activa: number;
  };
  recetas: { id: string; nombre: string; precio_usd: number; costo_usd: number }[];
  ingredientes: {
    id: string;
    nombre: string;
    unidad: string;
    presentacion: number;
    precio_usd: number;
  }[];
  clientes: { id: string; nombre: string; telefono: string }[];
  resumenMes: {
    mes: string;
    ingresos_usd: number;
    ingresos_bs: number;
    gastos_usd: number;
    gastos_bs: number;
    ganancia_usd: number;
    por_cobrar_usd: number;
    deudores: { nombre: string; saldo_usd: number }[];
    entregas_hoy: { cliente: string; hora: string; productos: string; falta_usd: number }[];
    entregas_manana: { cliente: string; hora: string; productos: string; falta_usd: number }[];
  };
}

export function buildBusinessContext(params: {
  tasas: ConfiguracionTasas;
  recetas: Receta[];
  ingredientes: Ingrediente[];
  clientes: Cliente[];
  encargos: Encargo[];
  gastos: Gasto[];
}): BusinessContextPayload {
  const { tasas, recetas, ingredientes, clientes, encargos, gastos } = params;
  const hoy = getTodayISO();
  const manana = addDaysISO(hoy, 1);
  const mesActual = getMonthKey(hoy);
  const clientesMap = new Map(clientes.map((c) => [c.id, c]));

  let ingresosUsd = 0;
  let ingresosBs = 0;
  encargos.forEach((e) => {
    if (e.estado === 'cancelado') return;
    (e.pagos || []).forEach((p) => {
      if (getMonthKey(p.fecha) === mesActual) {
        ingresosUsd += p.monto_usd;
        ingresosBs +=
          p.moneda_original === 'BS' ? p.monto_original : p.monto_usd * (p.tasa_cambio || 1);
      }
    });
  });

  let gastosUsd = 0;
  let gastosBs = 0;
  gastos.forEach((g) => {
    if (getMonthKey(g.fecha) === mesActual) {
      gastosUsd += g.monto_usd;
      gastosBs +=
        g.moneda_original === 'BS' ? g.monto_original : g.monto_usd * (g.tasa_cambio || 1);
    }
  });

  const deudoresMap = new Map<string, number>();
  let porCobrarUsd = 0;
  encargos.forEach((e) => {
    if (e.estado === 'cancelado') return;
    const r = calcularResumenEncargo(e);
    if (r.saldoPendienteUsd > 0.01) {
      porCobrarUsd += r.saldoPendienteUsd;
      const cliNombre = clientesMap.get(e.cliente_id)?.nombre || 'Cliente';
      deudoresMap.set(cliNombre, round2((deudoresMap.get(cliNombre) || 0) + r.saldoPendienteUsd));
    }
  });

  const mapEntrega = (e: Encargo) => ({
    cliente: clientesMap.get(e.cliente_id)?.nombre || 'Cliente',
    hora: e.hora_entrega,
    productos: e.items.map((i) => `${i.cantidad}x ${i.nombre_producto}`).join(', '),
    falta_usd: calcularResumenEncargo(e).saldoPendienteUsd,
  });

  return {
    hoy,
    manana,
    tasas: {
      bcv_usd: tasas.tasa_bcv_usd,
      bcv_eur: tasas.tasa_bcv_eur,
      referencia: tasas.tasa_referencia,
      activa: tasas.tasa_activa,
      valor_activa: getTasaActivaValor(tasas),
    },
    recetas: recetas.slice(0, 40).map((r) => {
      const calc = calcularCostoReceta(r, ingredientes, 1);
      return {
        id: r.id,
        nombre: r.nombre,
        precio_usd: calc.precioFinalUsd,
        costo_usd: calc.costoTotalUsd,
      };
    }),
    ingredientes: ingredientes.slice(0, 50).map((i) => ({
      id: i.id,
      nombre: i.nombre,
      unidad: i.unidad,
      presentacion: i.presentacion_cantidad,
      precio_usd: i.precio_usd,
    })),
    clientes: clientes.slice(0, 40).map((c) => ({
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
    })),
    resumenMes: {
      mes: mesActual,
      ingresos_usd: round2(ingresosUsd),
      ingresos_bs: round2(ingresosBs),
      gastos_usd: round2(gastosUsd),
      gastos_bs: round2(gastosBs),
      ganancia_usd: round2(ingresosUsd - gastosUsd),
      por_cobrar_usd: round2(porCobrarUsd),
      deudores: Array.from(deudoresMap.entries()).map(([nombre, saldo_usd]) => ({
        nombre,
        saldo_usd,
      })),
      entregas_hoy: encargos
        .filter((e) => e.estado !== 'cancelado' && e.estado !== 'entregado' && e.fecha_entrega === hoy)
        .map(mapEntrega),
      entregas_manana: encargos
        .filter(
          (e) => e.estado !== 'cancelado' && e.estado !== 'entregado' && e.fecha_entrega === manana
        )
        .map(mapEntrega),
    },
  };
}

export interface GeminiApiResult {
  reply: string;
  toolCalls: AssistantToolCall[];
  isAI: boolean;
  errorCode?: string;
}

export async function askGeminiAssistant(
  messages: { role: 'user' | 'model'; text: string }[],
  currentTab: NavTab,
  businessContext: BusinessContextPayload
): Promise<GeminiApiResult> {
  const endpoint =
    (import.meta.env.VITE_GEMINI_PROXY_URL as string | undefined)?.trim() || '/api/gemini';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, currentTab, businessContext }),
    });

    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      return {
        reply: typeof data?.reply === 'string' ? data.reply : '',
        toolCalls: Array.isArray(data?.toolCalls) ? data.toolCalls : [],
        isAI: true,
      };
    }

    if (data?.error === 'GEMINI_NOT_CONFIGURED') {
      return {
        reply:
          '⚠️ Falta configurar la variable `GEMINI_API_KEY` (clave de Google AI Studio `AIzaSy...`) en Vercel → Project Settings → Environment Variables y volver a desplegar.',
        toolCalls: [],
        isAI: false,
        errorCode: 'GEMINI_NOT_CONFIGURED',
      };
    }

    if (data?.error === 'GEMINI_API_ERROR') {
      return {
        reply:
          `⚠️ No pude conectar con Gemini: ${data?.message || 'verifica tu GEMINI_API_KEY en Vercel'}. ` +
          'Si usas Google AI Studio, asegúrate de copiar una clave que comience por `AIzaSy...` y pegarla en Vercel.',
        toolCalls: [],
        isAI: false,
        errorCode: 'GEMINI_API_ERROR',
      };
    }
  } catch {
    // Fallback local solo cuando no existe /api/gemini (ej. vite dev local sin vercel dev)
  }

  // Fallback local simple para consultas frecuentes
  const last = [...messages].reverse().find((m) => m.role === 'user')?.text.toLowerCase() || '';
  if (last.includes('ganado') || last.includes('ganancia')) {
    return {
      reply: '',
      toolCalls: [{ name: 'consultar_resumen_financiero', args: { tipo_consulta: 'ganancias_mes' } }],
      isAI: false,
    };
  }
  if (last.includes('debe') || last.includes('cobrar')) {
    return {
      reply: '',
      toolCalls: [{ name: 'consultar_resumen_financiero', args: { tipo_consulta: 'por_cobrar' } }],
      isAI: false,
    };
  }
  if (last.includes('pdf')) {
    return {
      reply: '',
      toolCalls: [{ name: 'generar_reporte_o_navegar', args: { accion: 'descargar_pdf' } }],
      isAI: false,
    };
  }
  if (last.includes('excel')) {
    return {
      reply: '',
      toolCalls: [{ name: 'generar_reporte_o_navegar', args: { accion: 'descargar_excel' } }],
      isAI: false,
    };
  }

  return {
    reply:
      '¡Hola Elvia! 💗 En este momento estoy en modo local sin conexión al servidor `/api/gemini`. En tu enlace publicado de Vercel (`dulce-samantha-app.vercel.app`) podré ejecutar todas las órdenes inteligentes con Gemini.',
    toolCalls: [],
    isAI: false,
  };
}

export function normalizeText(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function inferMetodoPago(raw: string | undefined, moneda: Moneda): MetodoPago {
  const n = normalizeText(raw || '');
  if (n.includes('pago movil') || n.includes('movil')) return 'Pago Móvil';
  if (n.includes('zelle') || n.includes('binance') || n.includes('paypal')) return 'Zelle/Otro';
  if (n.includes('transfer')) return 'Transferencia';
  if (n.includes('efectivo') && (n.includes('bs') || n.includes('bolivar') || moneda === 'BS')) {
    return 'Efectivo Bs';
  }
  if (n.includes('efectivo')) return 'Efectivo $';
  return moneda === 'BS' ? 'Pago Móvil' : 'Efectivo $';
}

export function inferCategoriaGasto(raw: string | undefined, desc: string): CategoriaGasto {
  const n = normalizeText(`${raw || ''} ${desc}`);
  if (n.includes('empaque') || n.includes('caja') || n.includes('base') || n.includes('lazo')) {
    return 'Empaques';
  }
  if (n.includes('gas') || n.includes('luz') || n.includes('agua') || n.includes('servicio')) {
    return 'Gas/Servicios';
  }
  if (n.includes('delivery') || n.includes('envio') || n.includes('transporte') || n.includes('gasolina')) {
    return 'Delivery/Transporte';
  }
  if (
    n.includes('perdida') ||
    n.includes('perdi') ||
    n.includes('dano') ||
    n.includes('quemo') ||
    n.includes('otro')
  ) {
    return 'Otros';
  }
  return 'Ingredientes';
}

export function inferUnidadMedida(raw: string | undefined, nombre: string): UnidadMedida {
  const n = normalizeText(raw || '');
  if (n === 'kg' || n.includes('kilo')) return 'kg';
  if (n === 'ml' || n.includes('mili')) return 'ml';
  if (n === 'l' || n.includes('litro')) return 'l';
  if (n === 'unidad' || n.includes('und') || n.includes('carton') || n.includes('huevo')) {
    return 'unidad';
  }
  const nom = normalizeText(nombre);
  if (nom.includes('huevo') || nom.includes('caja') || nom.includes('base')) return 'unidad';
  if (nom.includes('leche liquida') || nom.includes('aceite') || nom.includes('esencia')) return 'ml';
  return 'g';
}

export function formatResumenConsulta(
  tipo: string,
  ctx: BusinessContextPayload
): string {
  const r = ctx.resumenMes;
  switch (tipo) {
    case 'ganancias_mes':
      return (
        `En lo que va de este mes (${r.mes}):\n` +
        `• Dinero cobrado: ${formatUSD(r.ingresos_usd)} (${formatBs(r.ingresos_bs)})\n` +
        `• Total gastos: ${formatUSD(r.gastos_usd)} (${formatBs(r.gastos_bs)})\n` +
        `• Ganancia neta real: ${formatUSD(r.ganancia_usd)}`
      );
    case 'por_cobrar':
      if (r.deudores.length === 0) {
        return '¡Buenas noticias, Elvia! No tienes ninguna cuenta pendiente por cobrar en este momento. Todos tus clientes están al día.';
      }
      return (
        `Tienes ${formatUSD(r.por_cobrar_usd)} por cobrar en total:\n` +
        r.deudores.map((d) => `• ${d.nombre}: ${formatUSD(d.saldo_usd)}`).join('\n')
      );
    case 'entregas_hoy':
      if (r.entregas_hoy.length === 0) {
        return 'No tienes entregas pendientes programadas para hoy.';
      }
      return (
        `Tienes ${r.entregas_hoy.length} entrega(s) para hoy:\n` +
        r.entregas_hoy
          .map(
            (e) =>
              `• ${e.cliente} (${e.hora}): ${e.productos}` +
              (e.falta_usd > 0 ? ` — Falta ${formatUSD(e.falta_usd)}` : ' — Pagado')
          )
          .join('\n')
      );
    case 'entregas_manana':
      if (r.entregas_manana.length === 0) {
        return 'No tienes entregas programadas para mañana.';
      }
      return (
        `Tienes ${r.entregas_manana.length} entrega(s) para mañana:\n` +
        r.entregas_manana
          .map(
            (e) =>
              `• ${e.cliente} (${e.hora}): ${e.productos}` +
              (e.falta_usd > 0 ? ` — Falta ${formatUSD(e.falta_usd)}` : ' — Pagado')
          )
          .join('\n')
      );
    default:
      return (
        `Resumen actual de Dulce Samantha:\n` +
        `• Cobrado este mes: ${formatUSD(r.ingresos_usd)}\n` +
        `• Gastos este mes: ${formatUSD(r.gastos_usd)}\n` +
        `• Ganancia neta: ${formatUSD(r.ganancia_usd)}\n` +
        `• Por cobrar: ${formatUSD(r.por_cobrar_usd)}\n` +
        `• Entregas hoy: ${r.entregas_hoy.length} · Mañana: ${r.entregas_manana.length}`
      );
  }
}
