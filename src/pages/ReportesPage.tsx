import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileText, Printer, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  addDaysISO,
  formatBs,
  formatFechaCorta,
  formatUSD,
  getMonthKey,
  getTodayISO,
  NEGOCIO_NOMBRE,
  NEGOCIO_TELEFONO_LOCAL,
  round2,
} from '../utils/format';
import {
  calcularDatosReporte,
  exportReporteExcel,
  exportReportePDF,
} from '../utils/reportExporters';
import { HelpButton } from '../components/HelpButton';
import { BrandLogo } from '../components/BrandLogo';

type RangoPreset = 'hoy' | 'semana' | 'mes' | 'personalizado';

export const ReportesPage: React.FC = () => {
  const { encargos, gastos, clientes, showToast } = useApp();
  const today = getTodayISO();
  const monthStart = `${today.slice(0, 7)}-01`;

  const [preset, setPreset] = useState<RangoPreset>('mes');
  const [desde, setDesde] = useState(monthStart);
  const [hasta, setHasta] = useState(today);

  const applyPreset = (p: RangoPreset) => {
    setPreset(p);
    if (p === 'hoy') {
      setDesde(today);
      setHasta(today);
    } else if (p === 'semana') {
      setDesde(addDaysISO(today, -6));
      setHasta(today);
    } else if (p === 'mes') {
      setDesde(monthStart);
      setHasta(today);
    }
  };

  // Datos filtrados por rango
  const reporte = useMemo(
    () => calcularDatosReporte(encargos, gastos, clientes, desde, hasta),
    [encargos, gastos, clientes, desde, hasta]
  );

  // Gráfico mensual: Ingresos vs Gastos (últimos 6 meses con actividad)
  const serieMensual = useMemo(() => {
    const map = new Map<string, { mes: string; ingresos: number; gastos: number }>();

    const ensure = (mk: string) => {
      if (!map.has(mk)) {
        const [y, m] = mk.split('-').map(Number);
        const label =
          y && m
            ? new Date(y, m - 1, 1).toLocaleDateString('es-VE', {
                month: 'short',
                year: '2-digit',
              })
            : mk;
        map.set(mk, { mes: label, ingresos: 0, gastos: 0 });
      }
      return map.get(mk)!;
    };

    ensure(getMonthKey(today));

    encargos.forEach((e) => {
      if (e.estado === 'cancelado') return;
      (e.pagos || []).forEach((p) => {
        const row = ensure(getMonthKey(p.fecha));
        row.ingresos = round2(row.ingresos + p.monto_usd);
      });
    });

    gastos.forEach((g) => {
      const row = ensure(getMonthKey(g.fecha));
      row.gastos = round2(row.gastos + g.monto_usd);
    });

    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([, v]) => v);
  }, [encargos, gastos, today]);

  // Exportar a Excel profesional (.xlsx) con ExcelJS
  const handleExportExcel = async () => {
    const ok = await exportReporteExcel(reporte, desde, hasta);
    if (!ok) {
      showToast('No hay ingresos ni gastos registrados en el período seleccionado.', 'info');
      return;
    }
    showToast('Archivo Excel (.xlsx) descargado ✨');
  };

  // Descargar archivo PDF real con jsPDF + autoTable
  const handleDownloadPDF = () => {
    exportReportePDF(reporte, desde, hasta);
    showToast('Reporte PDF descargado 📄');
  };

  return (
    <div className="space-y-6">
      {/* Encabezado solo visible al imprimir PDF */}
      <div className="hidden print-only border-b-2 border-[#D81B60] pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" />
            <div>
              <h1 className="font-display text-2xl font-bold text-[#374151]">
                {NEGOCIO_NOMBRE} — Cierre Financiero
              </h1>
              <p className="text-xs text-[#6B7280]">
                Teléfono / WhatsApp: {NEGOCIO_TELEFONO_LOCAL} · Periodo: {desde} al {hasta}
              </p>
            </div>
          </div>
          <p className="text-xs text-[#6B7280]">Generado el {formatFechaCorta(today)}</p>
        </div>
      </div>

      {/* Header pantalla */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
            Reportes y Cierre Financiero 📊
          </h1>
          <p className="text-sm text-[#6B7280]">
            Dinero cobrado, gastos, desglose por método de pago y exportación a Excel o PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HelpButton
            pantalla="Reportes y Cierre Financiero"
            pasos={[
              {
                emoji: '📅',
                titulo: 'Elige el periodo',
                detalle:
                  'Selecciona Hoy, Esta Semana, Este Mes o elige tus propias fechas para hacer tu cierre.',
              },
              {
                emoji: '💳',
                titulo: 'Cuadra por método de pago',
                detalle:
                  'Mira exactamente cuánto entró por Pago Móvil, Efectivo $, Efectivo Bs, Transferencia o Zelle.',
              },
              {
                emoji: '📄',
                titulo: 'Exporta a Excel o imprime PDF',
                detalle:
                  'Usa los botones de arriba para guardar un archivo CSV para Excel o imprimir un reporte limpio con el logo de Dulce Samantha.',
              },
            ]}
          />

          <button
            type="button"
            data-tour="reportes-btn-excel"
            onClick={handleExportExcel}
            className="btn-pastel px-3.5 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Exportar Excel
          </button>

          <button
            type="button"
            data-tour="reportes-btn-pdf"
            onClick={handleDownloadPDF}
            className="btn-cherry px-3.5 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-4 h-4" /> Descargar PDF
          </button>

          <button
            type="button"
            data-tour="reportes-btn-print"
            onClick={() => window.print()}
            className="px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-white border border-pink-200 text-[#374151] hover:bg-pink-50 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#D81B60]" /> Imprimir
          </button>
        </div>
      </div>

      {/* Selector de rango */}
      <div className="card-soft rounded-3xl p-4 flex flex-wrap items-end justify-between gap-3 no-print">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['hoy', 'Hoy'],
              ['semana', 'Últimos 7 días'],
              ['mes', 'Este Mes'],
              ['personalizado', 'Personalizado'],
            ] as [RangoPreset, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
                preset === id
                  ? 'bg-[#D81B60] text-white'
                  : 'bg-[#FFF8FA] border border-pink-200 text-[#374151] hover:bg-pink-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div>
            <label className="block text-[10px] font-bold text-[#6B7280]">Desde</label>
            <input
              type="date"
              value={desde}
              onChange={(e) => {
                setPreset('personalizado');
                setDesde(e.target.value);
              }}
              className="px-3 py-1.5 rounded-xl border border-pink-200 text-xs font-semibold"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#6B7280]">Hasta</label>
            <input
              type="date"
              value={hasta}
              onChange={(e) => {
                setPreset('personalizado');
                setHasta(e.target.value);
              }}
              className="px-3 py-1.5 rounded-xl border border-pink-200 text-xs font-semibold"
            />
          </div>
        </div>
      </div>

      {/* 3 Tarjetas de Cierre Financiero */}
      <div data-tour="reportes-resumen" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-3d rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#6B7280]">Dinero Cobrado</span>
            <TrendingUp className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-2xl font-extrabold text-emerald-700 mt-2">
            {formatUSD(reporte.totalCobradoUsd)}
          </p>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {formatBs(reporte.totalCobradoBs)} ({reporte.pagosRango.length} cobro(s))
          </p>
        </div>

        <div className="card-3d rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#6B7280]">Gastos Registrados</span>
            <TrendingDown className="w-5 h-5 text-rose-600" />
          </div>
          <p className="text-2xl font-extrabold text-rose-700 mt-2">
            {formatUSD(reporte.totalGastosUsd)}
          </p>
          <p className="text-xs text-[#6B7280] mt-0.5">
            {formatBs(reporte.totalGastosBs)} ({reporte.gastosRango.length} gasto(s))
          </p>
        </div>

        <div className="card-3d rounded-3xl p-5 bg-gradient-to-br from-white via-[#FFF8FA] to-[#FCE4EC]/60">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-[#C2185B]">Ganancia Real en Mano</span>
            <Wallet className="w-5 h-5 text-[#D81B60]" />
          </div>
          <p
            className={`text-2xl font-extrabold mt-2 ${
              reporte.gananciaUsd >= 0 ? 'text-[#374151]' : 'text-rose-700'
            }`}
          >
            {formatUSD(reporte.gananciaUsd)}
          </p>
          <p className="text-xs text-[#6B7280] mt-0.5">{formatBs(reporte.gananciaBs)}</p>
        </div>
      </div>

      {/* Desglose por método de pago */}
      <div data-tour="reportes-metodos" className="card-soft rounded-3xl p-5">
        <h3 className="text-sm font-extrabold text-[#374151] mb-3">
          Desglose de ingresos por método de pago
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {reporte.metodos.map((m) => (
            <div
              key={m.metodo}
              className="p-3.5 rounded-2xl bg-[#FFF8FA] border border-pink-100 text-center"
            >
              <p className="text-xs font-bold text-[#C2185B]">{m.metodo}</p>
              <p className="text-lg font-extrabold text-[#374151] mt-1">{formatUSD(m.usd)}</p>
              <p className="text-[11px] text-[#6B7280]">{formatBs(m.bs)}</p>
              <p className="text-[10px] text-[#6B7280] mt-0.5">{m.count} operación(es)</p>
            </div>
          ))}
        </div>
      </div>

      {/* Gráficos Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 card-soft rounded-3xl p-5">
          <h3 className="text-sm font-extrabold text-[#374151] mb-4">
            Ingresos vs. Gastos por mes (USD $)
          </h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serieMensual}>
                <CartesianGrid strokeDasharray="3 3" stroke="#FCE4EC" />
                <XAxis dataKey="mes" tick={{ fontSize: 12, fill: '#6B7280' }} />
                <YAxis tick={{ fontSize: 12, fill: '#6B7280' }} />
                <Tooltip
                  formatter={(value: number) => formatUSD(value)}
                  contentStyle={{
                    borderRadius: '16px',
                    border: '1px solid #F8BBD0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="ingresos" name="Ingresos ($)" fill="#10B981" radius={[8, 8, 0, 0]} />
                <Bar dataKey="gastos" name="Gastos ($)" fill="#D81B60" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 card-soft rounded-3xl p-5">
          <h3 className="text-sm font-extrabold text-[#374151] mb-4">
            Top productos más pedidos (en el periodo)
          </h3>
          {reporte.topProductos.length === 0 ? (
            <p className="text-xs text-[#6B7280] text-center py-12">
              No hay productos registrados en este rango de fechas.
            </p>
          ) : (
            <div className="space-y-3">
              {reporte.topProductos.map((prod, i) => {
                const maxCant = reporte.topProductos[0]?.cantidad || 1;
                const pct = Math.round((prod.cantidad / maxCant) * 100);
                return (
                  <div key={prod.nombre} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-[#374151] truncate">
                        {i + 1}. {prod.nombre}
                      </span>
                      <span className="font-extrabold text-[#C2185B] shrink-0">
                        {prod.cantidad} und · {formatUSD(prod.ventasUsd)}
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-pink-50 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#F48FB1] to-[#D81B60]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Tabla imprimible de movimientos */}
      <div className="card-soft rounded-3xl p-5 overflow-x-auto">
        <h3 className="text-sm font-extrabold text-[#374151] mb-3">
          Detalle de cobros recibidos en el periodo ({reporte.pagosRango.length})
        </h3>
        {reporte.pagosRango.length === 0 ? (
          <p className="text-xs text-[#6B7280] py-4 text-center">
            Sin cobros registrados en estas fechas.
          </p>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-pink-100 text-[#C2185B] uppercase">
                <th className="py-2 pr-3">Fecha</th>
                <th className="py-2 pr-3">Encargo</th>
                <th className="py-2 pr-3">Cliente</th>
                <th className="py-2 pr-3">Método</th>
                <th className="py-2 pr-3">Tasa guardada</th>
                <th className="py-2 text-right">Equiv. USD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-pink-50">
              {reporte.pagosRango.map((p, idx) => (
                <tr key={idx}>
                  <td className="py-2 pr-3">{formatFechaCorta(p.fecha)}</td>
                  <td className="py-2 pr-3 font-bold">#{p.encargoNum}</td>
                  <td className="py-2 pr-3">{p.cliente}</td>
                  <td className="py-2 pr-3">{p.metodo}</td>
                  <td className="py-2 pr-3">Bs. {p.tasa.toFixed(2)}</td>
                  <td className="py-2 text-right font-extrabold text-emerald-700">
                    {formatUSD(p.montoUsd)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
