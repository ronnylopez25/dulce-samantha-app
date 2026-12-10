import { Encargo, Ingrediente, Receta, UnidadMedida } from '../types';
import { round2, round4 } from './format';

export interface CalculoReceta {
  costoIngredientesUsd: number;
  costoIndirectoUsd: number;
  costoEmpaqueUsd: number;
  costoTotalUsd: number;
  precioSugeridoUsd: number;
  precioFinalUsd: number;
  gananciaNetaUsd: number;
  margenRealPct: number;
  detalleIngredientes: {
    ingrediente: Ingrediente;
    cantidadEscalada: number;
    costoUsd: number;
  }[];
}

export function calcularCostoUnitarioIngrediente(ing: Ingrediente): number {
  if (!ing.presentacion_cantidad || ing.presentacion_cantidad <= 0) return 0;
  return ing.precio_usd / ing.presentacion_cantidad;
}

export function calcularCostoReceta(
  receta: Receta,
  ingredientes: Ingrediente[],
  escala = 1
): CalculoReceta {
  const ingMap = new Map(ingredientes.map((i) => [i.id, i]));
  const factor = escala > 0 ? escala : 1;

  const detalleIngredientes: CalculoReceta['detalleIngredientes'] = [];
  let costoIngredientesUsd = 0;

  for (const item of receta.ingredientes || []) {
    const ing = ingMap.get(item.ingrediente_id);
    if (!ing) continue;
    const cantidadEscalada = round4(item.cantidad * factor);
    const costoUnit = calcularCostoUnitarioIngrediente(ing);
    const costoUsd = round4(costoUnit * cantidadEscalada);
    costoIngredientesUsd += costoUsd;
    detalleIngredientes.push({
      ingrediente: ing,
      cantidadEscalada,
      costoUsd,
    });
  }

  const costoEmpaqueUsd = round2((receta.costo_empaque_usd || 0) * factor);
  const costoIndirectoUsd =
    receta.tipo_costo_indirecto === 'porcentaje'
      ? round2(costoIngredientesUsd * ((receta.costo_indirecto_valor || 0) / 100))
      : round2((receta.costo_indirecto_valor || 0) * factor);

  const costoTotalUsd = round2(costoIngredientesUsd + costoIndirectoUsd + costoEmpaqueUsd);
  const precioSugeridoUsd = round2(
    costoTotalUsd * (1 + (receta.margen_ganancia_pct || 0) / 100)
  );
  const precioFinalUsd =
    receta.usar_precio_manual && receta.precio_venta_manual_usd != null
      ? round2(receta.precio_venta_manual_usd * factor)
      : precioSugeridoUsd;

  const gananciaNetaUsd = round2(precioFinalUsd - costoTotalUsd);
  const margenRealPct =
    costoTotalUsd > 0 ? round2((gananciaNetaUsd / costoTotalUsd) * 100) : 0;

  return {
    costoIngredientesUsd: round2(costoIngredientesUsd),
    costoIndirectoUsd,
    costoEmpaqueUsd,
    costoTotalUsd,
    precioSugeridoUsd,
    precioFinalUsd,
    gananciaNetaUsd,
    margenRealPct,
    detalleIngredientes,
  };
}

export interface ResumenEncargo {
  totalUsd: number;
  totalPagadoUsd: number;
  totalPagadoBsHistorico: number;
  saldoPendienteUsd: number;
  estaPagado: boolean;
  porcentajePagado: number;
  gananciaEstimadaUsd: number;
}

export function calcularResumenEncargo(encargo: Encargo): ResumenEncargo {
  const totalUsd = round2(encargo.total_usd || 0);
  const pagos = encargo.pagos || [];
  const totalPagadoUsd = round2(pagos.reduce((acc, p) => acc + (p.monto_usd || 0), 0));
  const totalPagadoBsHistorico = round2(
    pagos.reduce(
      (acc, p) =>
        acc +
        (p.moneda_original === 'BS'
          ? p.monto_original
          : (p.monto_usd || 0) * (p.tasa_cambio || 1)),
      0
    )
  );
  const saldoPendienteUsd = round2(Math.max(0, totalUsd - totalPagadoUsd));
  const estaPagado = totalUsd > 0 ? saldoPendienteUsd <= 0.01 : true;
  const porcentajePagado =
    totalUsd > 0 ? Math.min(100, Math.round((totalPagadoUsd / totalUsd) * 100)) : 100;
  const gananciaEstimadaUsd = round2(totalUsd - (encargo.costo_estimado_usd || 0));

  return {
    totalUsd,
    totalPagadoUsd,
    totalPagadoBsHistorico,
    saldoPendienteUsd,
    estaPagado,
    porcentajePagado,
    gananciaEstimadaUsd,
  };
}

export interface ItemListaCompras {
  ingredienteId: string;
  nombre: string;
  unidad: UnidadMedida;
  cantidadTotal: number;
  presentacionCantidad: number;
  presentacionesEstimadas: number;
  costoEstimadoUsd: number;
  usadoEnEncargos: number;
}

export function calcularListaCompras(
  encargos: Encargo[],
  recetas: Receta[],
  ingredientes: Ingrediente[],
  fechaInicio: string,
  fechaFin: string
): {
  items: ItemListaCompras[];
  encargosIncluidos: Encargo[];
  totalEstimadoUsd: number;
} {
  const recetasMap = new Map(recetas.map((r) => [r.id, r]));
  const ingMap = new Map(ingredientes.map((i) => [i.id, i]));

  const encargosIncluidos = encargos.filter(
    (e) =>
      e.estado !== 'cancelado' &&
      e.estado !== 'entregado' &&
      e.fecha_entrega >= fechaInicio &&
      e.fecha_entrega <= fechaFin
  );

  const acumulado = new Map<
    string,
    { cantidad: number; encargosSet: Set<string> }
  >();

  for (const encargo of encargosIncluidos) {
    for (const item of encargo.items || []) {
      if (!item.receta_id) continue;
      const receta = recetasMap.get(item.receta_id);
      if (!receta) continue;
      const multiplicador = (item.cantidad || 1) * (item.escala || 1);

      for (const ri of receta.ingredientes || []) {
        const prev = acumulado.get(ri.ingrediente_id) || {
          cantidad: 0,
          encargosSet: new Set<string>(),
        };
        prev.cantidad += ri.cantidad * multiplicador;
        prev.encargosSet.add(encargo.id);
        acumulado.set(ri.ingrediente_id, prev);
      }
    }
  }

  const items: ItemListaCompras[] = [];
  let totalEstimadoUsd = 0;

  for (const [ingId, data] of acumulado.entries()) {
    const ing = ingMap.get(ingId);
    if (!ing) continue;
    const cantidadTotal = round2(data.cantidad);
    const costoUnit = calcularCostoUnitarioIngrediente(ing);
    const costoEstimadoUsd = round2(costoUnit * cantidadTotal);
    const presentacionesEstimadas =
      ing.presentacion_cantidad > 0
        ? Math.ceil(cantidadTotal / ing.presentacion_cantidad)
        : 1;
    totalEstimadoUsd += costoEstimadoUsd;

    items.push({
      ingredienteId: ing.id,
      nombre: ing.nombre,
      unidad: ing.unidad,
      cantidadTotal,
      presentacionCantidad: ing.presentacion_cantidad,
      presentacionesEstimadas,
      costoEstimadoUsd,
      usadoEnEncargos: data.encargosSet.size,
    });
  }

  items.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  return {
    items,
    encargosIncluidos,
    totalEstimadoUsd: round2(totalEstimadoUsd),
  };
}
