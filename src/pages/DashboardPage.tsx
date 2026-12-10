import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  Receipt,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Encargo, NavTab } from '../types';
import { calcularResumenEncargo } from '../utils/calculations';
import {
  addDaysISO,
  formatBs,
  formatFechaCorta,
  formatHora12h,
  formatMonthLabel,
  formatUSD,
  getMonthKey,
  getTasaActivaValor,
  getTodayISO,
} from '../utils/format';
import { HelpButton } from '../components/HelpButton';
import { EmptyState } from '../components/EmptyState';

interface DashboardPageProps {
  onNavigate: (tab: NavTab) => void;
  onQuickNewOrder: () => void;
  onQuickNewExpense: () => void;
  onOpenOrder: (encargoId: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({
  onNavigate,
  onQuickNewOrder,
  onQuickNewExpense,
  onOpenOrder,
}) => {
  const { encargos, gastos, clientes, tasas } = useApp();
  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const next7Days = addDaysISO(today, 7);

  const [mesSeleccionado, setMesSeleccionado] = useState<string>(getMonthKey(today));
  const tasaActual = getTasaActivaValor(tasas);
  const clientesMap = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

  // Opciones de meses disponibles
  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>([getMonthKey(today)]);
    encargos.forEach((e) => {
      if (e.fecha_entrega) set.add(getMonthKey(e.fecha_entrega));
      (e.pagos || []).forEach((p) => {
        if (p.fecha) set.add(getMonthKey(p.fecha));
      });
    });
    gastos.forEach((g) => {
      if (g.fecha) set.add(getMonthKey(g.fecha));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [encargos, gastos, today]);

  // Métricas financieras del mes usando las tasas históricas exactas
  const metricas = useMemo(() => {
    let ingresosUsd = 0;
    let ingresosBs = 0;

    encargos.forEach((e) => {
      if (e.estado === 'cancelado') return;
      (e.pagos || []).forEach((p) => {
        if (getMonthKey(p.fecha) === mesSeleccionado) {
          ingresosUsd += p.monto_usd;
          ingresosBs +=
            p.moneda_original === 'BS' ? p.monto_original : p.monto_usd * (p.tasa_cambio || 1);
        }
      });
    });

    let gastosUsd = 0;
    let gastosBs = 0;
    gastos.forEach((g) => {
      if (getMonthKey(g.fecha) === mesSeleccionado) {
        gastosUsd += g.monto_usd;
        gastosBs +=
          g.moneda_original === 'BS' ? g.monto_original : g.monto_usd * (g.tasa_cambio || 1);
      }
    });

    const gananciaUsd = ingresosUsd - gastosUsd;
    const gananciaBs = ingresosBs - gastosBs;

    // Cuentas por cobrar globales (todos los encargos activos con saldo pendiente)
    let porCobrarUsd = 0;
    let cantidadPorCobrar = 0;
    encargos.forEach((e) => {
      if (e.estado === 'cancelado') return;
      const r = calcularResumenEncargo(e);
      if (r.saldoPendienteUsd > 0.01) {
        porCobrarUsd += r.saldoPendienteUsd;
        cantidadPorCobrar += 1;
      }
    });

    return {
      ingresosUsd,
      ingresosBs,
      gastosUsd,
      gastosBs,
      gananciaUsd,
      gananciaBs,
      porCobrarUsd,
      porCobrarBs: porCobrarUsd * tasaActual,
      cantidadPorCobrar,
    };
  }, [encargos, gastos, mesSeleccionado, tasaActual]);

  // Próximas entregas agrupadas
  const proximasEntregas = useMemo(() => {
    const activos = encargos
      .filter(
        (e) =>
          e.estado !== 'cancelado' &&
          e.estado !== 'entregado' &&
          e.fecha_entrega >= today &&
          e.fecha_entrega <= next7Days
      )
      .sort((a, b) =>
        `${a.fecha_entrega} ${a.hora_entrega}`.localeCompare(
          `${b.fecha_entrega} ${b.hora_entrega}`
        )
      );

    return {
      hoy: activos.filter((e) => e.fecha_entrega === today),
      manana: activos.filter((e) => e.fecha_entrega === tomorrow),
      semana: activos.filter((e) => e.fecha_entrega > tomorrow && e.fecha_entrega <= next7Days),
    };
  }, [encargos, today, tomorrow, next7Days]);

  const totalProximas =
    proximasEntregas.hoy.length +
    proximasEntregas.manana.length +
    proximasEntregas.semana.length;

  const renderEntregaRow = (encargo: Encargo) => {
    const cliente = clientesMap.get(encargo.cliente_id);
    const resumen = calcularResumenEncargo(encargo);
    const productosTxt =
      encargo.items.map((i) => `${i.cantidad}x ${i.nombre_producto}`).join(', ') ||
      'Encargo personalizado';

    return (
      <motion.button
        key={encargo.id}
        type="button"
        whileHover={{ y: -2 }}
        onClick={() => onOpenOrder(encargo.id)}
        className="w-full text-left p-3.5 rounded-2xl bg-white border border-pink-100 hover:border-[#F48FB1] shadow-xs hover:shadow-md transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer"
      >
        <div className="flex items-start gap-3 min-w-0">
          {encargo.foto_referencia_url ? (
            <img
              src={encargo.foto_referencia_url}
              alt="Referencia"
              className="w-12 h-12 rounded-xl object-cover border border-pink-200 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#FFF0F5] to-[#F8BBD0] flex items-center justify-center text-[#C2185B] font-extrabold text-sm shrink-0">
              #{encargo.numero_encargo}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-bold text-sm text-[#374151] truncate">
                {cliente?.nombre || 'Cliente'}
              </p>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2185B] bg-pink-50 px-2 py-0.5 rounded-full">
                <Clock className="w-3 h-3" /> {formatHora12h(encargo.hora_entrega)}
              </span>
            </div>
            <p className="text-xs text-[#6B7280] truncate mt-0.5">{productosTxt}</p>
            {encargo.fecha_entrega > tomorrow && (
              <p className="text-[11px] text-[#6B7280] mt-0.5">
                📅 {formatFechaCorta(encargo.fecha_entrega)}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-pink-50">
          {resumen.estaPagado ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <CheckCircle2 className="w-3.5 h-3.5" /> Pagado
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <AlertCircle className="w-3.5 h-3.5" /> Falta {formatUSD(resumen.saldoPendienteUsd)}
            </span>
          )}
          <ArrowRight className="w-4 h-4 text-[#F48FB1]" />
        </div>
      </motion.button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Encabezado y selector de mes */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
            ¡Hola, Elvia! 🌸
          </h1>
          <p className="text-sm text-[#6B7280] mt-0.5">
            Resumen claro de tus ventas, gastos y próximas entregas en Dulce Samantha.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mesSeleccionado}
            onChange={(e) => setMesSeleccionado(e.target.value)}
            className="px-3.5 py-2 rounded-2xl bg-white border border-[#F8BBD0] text-sm font-bold text-[#374151] focus:outline-none focus:ring-2 focus:ring-[#F48FB1] cursor-pointer"
          >
            {mesesDisponibles.map((m) => (
              <option key={m} value={m}>
                📅 {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <HelpButton
            pantalla="Panel Principal"
            pasos={[
              {
                emoji: '🧁',
                titulo: 'Paso 1: Primero crea tus recetas',
                detalle:
                  'Entra a "Costos y Recetas" y anota tus ingredientes y tortas para saber exactamente cuánto te cuesta cada una.',
              },
              {
                emoji: '📋',
                titulo: 'Paso 2: Anota tus encargos y abonos',
                detalle:
                  'Usa el botón "+ Nuevo Encargo" para guardar los pedidos con fecha, foto de referencia y los abonos que te den.',
              },
              {
                emoji: '📊',
                titulo: 'Paso 3: Revisa tus ganancias',
                detalle:
                  'Aquí verás cuánto cobraste, cuánto gastaste y tu ganancia neta real, además de tus entregas de Hoy y Esta semana.',
              },
            ]}
            consejo="Si tienes alguna duda en cualquier pantalla, toca el botón rosado 'Asistente Dulce' abajo a la derecha."
          />
        </div>
      </div>

      {/* Guía rápida de 3 pasos cuando está empezando desde cero */}
      {encargos.length === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-3d rounded-3xl p-5 bg-gradient-to-r from-[#FFF0F5] via-white to-[#FFF8FA] border border-[#F8BBD0]"
        >
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-5 h-5 text-[#D81B60]" />
            <h2 className="font-extrabold text-base text-[#374151]">
              ¿Empezando desde cero? Sigue estos 3 pasos fáciles:
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('recetas')}
              className="p-3.5 rounded-2xl bg-white border border-pink-100 hover:border-[#D81B60] text-left transition cursor-pointer"
            >
              <p className="font-extrabold text-[#C2185B]">1. Carga tus Recetas y Costos</p>
              <p className="text-[#6B7280] mt-1">
                Anota harina, huevos, queso y arma tus tortas para calcular el precio ideal.
              </p>
            </button>
            <button
              type="button"
              onClick={onQuickNewOrder}
              className="p-3.5 rounded-2xl bg-white border border-pink-100 hover:border-[#D81B60] text-left transition cursor-pointer"
            >
              <p className="font-extrabold text-[#C2185B]">2. Anota tu primer Encargo</p>
              <p className="text-[#6B7280] mt-1">
                Registra cliente, fecha de entrega, foto de referencia y su abono inicial.
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('reportes')}
              className="p-3.5 rounded-2xl bg-white border border-pink-100 hover:border-[#D81B60] text-left transition cursor-pointer"
            >
              <p className="font-extrabold text-[#C2185B]">3. Revisa Ganancias y Excel</p>
              <p className="text-[#6B7280] mt-1">
                Mira tus ingresos vs. gastos y descarga reportes en Excel (.xlsx) o PDF.
              </p>
            </button>
          </div>
        </motion.div>
      )}

      {/* Accesos rápidos en 1 clic */}
      <div id="tour-accesos" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={onQuickNewOrder}
          className="btn-cherry p-4 rounded-2xl flex items-center justify-center gap-2.5 text-sm font-bold cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          Nuevo Encargo
        </button>

        <button
          type="button"
          onClick={onQuickNewExpense}
          className="btn-pastel p-4 rounded-2xl flex items-center justify-center gap-2.5 text-sm font-bold cursor-pointer"
        >
          <Receipt className="w-5 h-5" />
          Registrar Gasto
        </button>

        <button
          type="button"
          onClick={() => onNavigate('recetas')}
          className="bg-white border border-[#F8BBD0] hover:bg-[#FFF8FA] text-[#374151] p-4 rounded-2xl flex items-center justify-center gap-2.5 text-sm font-bold shadow-xs transition cursor-pointer"
        >
          <Calculator className="w-5 h-5 text-[#D81B60]" />
          Calculadora de Costos
        </button>
      </div>

      {/* Tarjetas Resumen del Mes (estilo 3D suave) */}
      <div data-tour="dashboard-cards" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.04 }}
          className="card-3d rounded-3xl p-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-[#6B7280]">
              Ingresos Cobrados
            </span>
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-emerald-700">
            {formatUSD(metricas.ingresosUsd)}
          </p>
          <p className="text-xs font-semibold text-[#6B7280] mt-1">
            {formatBs(metricas.ingresosBs)} <span className="font-normal">(tasa histórica)</span>
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.08 }}
          className="card-3d rounded-3xl p-5"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-[#6B7280]">
              Total Gastos
            </span>
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <TrendingDown className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-rose-700">
            {formatUSD(metricas.gastosUsd)}
          </p>
          <p className="text-xs font-semibold text-[#6B7280] mt-1">
            {formatBs(metricas.gastosBs)} <span className="font-normal">(tasa histórica)</span>
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.12 }}
          className="card-3d rounded-3xl p-5 bg-gradient-to-br from-white via-[#FFF8FA] to-[#FCE4EC]/50"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-[#C2185B]">
              Ganancia Neta Real
            </span>
            <div className="w-10 h-10 rounded-2xl bg-pink-100 text-[#D81B60] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
          <p
            className={`mt-3 text-2xl font-extrabold ${
              metricas.gananciaUsd >= 0 ? 'text-[#374151]' : 'text-rose-700'
            }`}
          >
            {formatUSD(metricas.gananciaUsd)}
          </p>
          <p className="text-xs font-semibold text-[#6B7280] mt-1">
            {formatBs(metricas.gananciaBs)}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
          onClick={() => onNavigate('clientes')}
          className="card-3d rounded-3xl p-5 cursor-pointer"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wide text-amber-800">
              Cuentas por Cobrar
            </span>
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-amber-700">
            {formatUSD(metricas.porCobrarUsd)}
          </p>
          <p className="text-xs font-semibold text-[#6B7280] mt-1">
            {formatBs(metricas.porCobrarBs)} · {metricas.cantidadPorCobrar} encargo(s)
          </p>
        </motion.div>
      </div>

      {/* Sección Destacada: Próximas Entregas */}
      <div data-tour="dashboard-entregas" className="card-3d rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FCE4EC] text-[#D81B60] flex items-center justify-center">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#374151]">Próximas Entregas</h2>
              <p className="text-xs text-[#6B7280]">
                {totalProximas} entrega(s) programada(s) para los próximos 7 días
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('encargos')}
            className="text-xs font-bold text-[#D81B60] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            Ver todos los encargos <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {totalProximas === 0 ? (
          <EmptyState
            type="cake"
            title="¡Agenda despejada esta semana!"
            description="No tienes entregas pendientes para los próximos 7 días. Cuando recibas un pedido nuevo, anótalo aquí para llevar el control."
            actionLabel="+ Anotar primer encargo"
            onAction={onQuickNewOrder}
          />
        ) : (
          <div className="space-y-5">
            {proximasEntregas.hoy.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#D81B60] text-white">
                    HOY · {proximasEntregas.hoy.length}
                  </span>
                  <span className="text-xs text-[#6B7280]">{formatFechaCorta(today)}</span>
                </div>
                <div className="space-y-2.5">{proximasEntregas.hoy.map(renderEntregaRow)}</div>
              </div>
            )}

            {proximasEntregas.manana.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-pink-100 text-[#AD1457]">
                    MAÑANA · {proximasEntregas.manana.length}
                  </span>
                  <span className="text-xs text-[#6B7280]">{formatFechaCorta(tomorrow)}</span>
                </div>
                <div className="space-y-2.5">{proximasEntregas.manana.map(renderEntregaRow)}</div>
              </div>
            )}

            {proximasEntregas.semana.length > 0 && (
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-900">
                    ESTA SEMANA · {proximasEntregas.semana.length}
                  </span>
                </div>
                <div className="space-y-2.5">{proximasEntregas.semana.map(renderEntregaRow)}</div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recordatorio sutil de tasa activa */}
      <div className="flex items-center justify-center gap-2 text-xs text-[#6B7280]">
        <DollarSign className="w-3.5 h-3.5 text-[#D81B60]" />
        <span>
          Referencia actual para conversiones del día: <strong>Bs. {tasaActual.toFixed(2)}</strong>
        </span>
      </div>
    </div>
  );
};
