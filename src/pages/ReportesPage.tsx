import React, { useMemo, useState } from 'react';
import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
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
import { METODOS_PAGO, MetodoPago } from '../types';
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

  const clientesMap = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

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
  const reporte = useMemo(() => {
    const pagosRango: {
      fecha: string;
      encargoNum: number;
      cliente: string;
      metodo: MetodoPago;
      moneda: string;
      montoOriginal: number;
      tasa: number;
      montoUsd: number;
      montoBs: number;
    }[] = [];

    const porMetodo = new Map<MetodoPago, { usd: number; bs: number; count: number }>();
    METODOS_PAGO.forEach((m) => porMetodo.set(m, { usd: 0, bs: 0, count: 0 }));

    encargos.forEach((e) => {
      if (e.estado === 'cancelado') return;
      const cliNombre = clientesMap.get(e.cliente_id)?.nombre || 'Cliente';
      (e.pagos || []).forEach((p) => {
        if (p.fecha >= desde && p.fecha <= hasta) {
          const montoBs =
            p.moneda_original === 'BS' ? p.monto_original : round2(p.monto_usd * p.tasa_cambio);
          pagosRango.push({
            fecha: p.fecha,
            encargoNum: e.numero_encargo,
            cliente: cliNombre,
            metodo: p.metodo_pago,
            moneda: p.moneda_original,
            montoOriginal: p.monto_original,
            tasa: p.tasa_cambio,
            montoUsd: p.monto_usd,
            montoBs,
          });
          const prev = porMetodo.get(p.metodo_pago) || { usd: 0, bs: 0, count: 0 };
          prev.usd = round2(prev.usd + p.monto_usd);
          prev.bs = round2(prev.bs + montoBs);
          prev.count += 1;
          porMetodo.set(p.metodo_pago, prev);
        }
      });
    });

    const gastosRango = gastos.filter((g) => g.fecha >= desde && g.fecha <= hasta);

    const totalCobradoUsd = round2(pagosRango.reduce((acc, p) => acc + p.montoUsd, 0));
    const totalCobradoBs = round2(pagosRango.reduce((acc, p) => acc + p.montoBs, 0));

    const totalGastosUsd = round2(gastosRango.reduce((acc, g) => acc + g.monto_usd, 0));
    const totalGastosBs = round2(
      gastosRango.reduce(
        (acc, g) =>
          acc + (g.moneda_original === 'BS' ? g.monto_original : g.monto_usd * g.tasa_cambio),
        0
      )
    );

    // Top productos pedidos en el rango (según fecha de entrega)
    const prodMap = new Map<string, { nombre: string; cantidad: number; ventasUsd: number }>();
    encargos
      .filter(
        (e) =>
          e.estado !== 'cancelado' && e.fecha_entrega >= desde && e.fecha_entrega <= hasta
      )
      .forEach((e) => {
        e.items.forEach((it) => {
          const key = it.nombre_producto.trim();
          const prev = prodMap.get(key) || { nombre: key, cantidad: 0, ventasUsd: 0 };
          prev.cantidad += it.cantidad;
          prev.ventasUsd = round2(prev.ventasUsd + it.precio_unitario_usd * it.cantidad);
          prodMap.set(key, prev);
        });
      });

    const topProductos = Array.from(prodMap.values())
      .sort((a, b) => b.cantidad - a.cantidad)
      .slice(0, 6);

    return {
      pagosRango: pagosRango.sort((a, b) => b.fecha.localeCompare(a.fecha)),
      gastosRango: gastosRango.sort((a, b) => b.fecha.localeCompare(a.fecha)),
      totalCobradoUsd,
      totalCobradoBs,
      totalGastosUsd,
      totalGastosBs,
      gananciaUsd: round2(totalCobradoUsd - totalGastosUsd),
      gananciaBs: round2(totalCobradoBs - totalGastosBs),
      metodos: METODOS_PAGO.map((m) => ({
        metodo: m,
        ...(porMetodo.get(m) || { usd: 0, bs: 0, count: 0 }),
      })),
      topProductos,
    };
  }, [encargos, gastos, clientesMap, desde, hasta]);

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
    if (reporte.pagosRango.length === 0 && reporte.gastosRango.length === 0) {
      showToast('No hay ingresos ni gastos registrados en el período seleccionado.', 'info');
      return;
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = NEGOCIO_NOMBRE;
    wb.created = new Date();

    const ws = wb.addWorksheet('Reporte Financiero', {
      views: [{ showGridLines: true }],
    });

    const thinPinkBorder: Partial<ExcelJS.Borders> = {
      top: { style: 'thin', color: { argb: 'FFF48FB1' } },
      left: { style: 'thin', color: { argb: 'FFF48FB1' } },
      bottom: { style: 'thin', color: { argb: 'FFF48FB1' } },
      right: { style: 'thin', color: { argb: 'FFF48FB1' } },
    };

    // 1. Banner superior
    ws.mergeCells('A1:H1');
    const titleCell = ws.getCell('A1');
    titleCell.value = 'DULCE SAMANTHA — REPORTE FINANCIERO';
    titleCell.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD81B60' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(1).height = 30;

    ws.mergeCells('A2:H2');
    const subCell = ws.getCell('A2');
    subCell.value = `Tel: ${NEGOCIO_TELEFONO_LOCAL}   |   Período: ${desde} al ${hasta}   |   Generado: ${today}`;
    subCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF880E4F' } };
    subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFCE4EC' } };
    subCell.alignment = { horizontal: 'center', vertical: 'middle' };
    ws.getRow(2).height = 22;

    // 2. Resumen General
    ws.mergeCells('A4:C4');
    const resBanner = ws.getCell('A4');
    resBanner.value = 'RESUMEN GENERAL DEL PERÍODO';
    resBanner.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    resBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC2185B' } };
    resBanner.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    ws.getRow(4).height = 22;

    const resHeader = ws.addRow(['Concepto', 'USD ($)', 'Bolívares Históricos (Bs.)']);
    resHeader.height = 20;
    resHeader.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF880E4F' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8BBD0' } };
      cell.border = thinPinkBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    const resumenRows: [string, number, number, boolean][] = [
      ['Ingresos Cobrados', reporte.totalCobradoUsd, reporte.totalCobradoBs, false],
      ['Total Gastos', reporte.totalGastosUsd, reporte.totalGastosBs, false],
      ['Ganancia Neta Real', reporte.gananciaUsd, reporte.gananciaBs, true],
    ];

    resumenRows.forEach(([label, usd, bs, highlight]) => {
      const row = ws.addRow([label, usd, bs]);
      row.height = 20;
      row.getCell(1).font = { name: 'Calibri', size: 10, bold: highlight };
      row.getCell(2).numFmt = '"$"#,##0.00';
      row.getCell(3).numFmt = '"Bs. "#,##0.00';
      row.eachCell((cell, colNumber) => {
        cell.border = thinPinkBorder;
        if (highlight) {
          cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF880E4F' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF0F5' } };
        }
        if (colNumber > 1) {
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      });
    });

    ws.addRow([]);

    // 3. Detalle de Ingresos
    const ingBannerRowIdx = ws.lastRow!.number + 1;
    ws.mergeCells(`A${ingBannerRowIdx}:H${ingBannerRowIdx}`);
    const ingBanner = ws.getCell(`A${ingBannerRowIdx}`);
    ingBanner.value = `DETALLE DE INGRESOS (${reporte.pagosRango.length})`;
    ingBanner.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    ingBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD81B60' } };
    ingBanner.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    ws.getRow(ingBannerRowIdx).height = 22;

    const ingHeaders = ws.addRow([
      'Fecha',
      'Encargo',
      'Cliente',
      'Método',
      'Moneda Original',
      'Monto Original',
      'Tasa Usada',
      'Equivalente USD',
    ]);
    ingHeaders.height = 20;
    ingHeaders.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF374151' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8BBD0' } };
      cell.border = thinPinkBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    if (reporte.pagosRango.length === 0) {
      const emptyRow = ws.addRow(['Sin ingresos en este período']);
      emptyRow.getCell(1).font = { italic: true, color: { argb: 'FF6B7280' } };
    } else {
      reporte.pagosRango.forEach((p, idx) => {
        const row = ws.addRow([
          p.fecha,
          `#${p.encargoNum}`,
          p.cliente,
          p.metodo,
          p.moneda,
          p.montoOriginal,
          p.tasa,
          p.montoUsd,
        ]);
        row.getCell(6).numFmt = '#,##0.00';
        row.getCell(7).numFmt = '#,##0.00';
        row.getCell(8).numFmt = '"$"#,##0.00';
        row.eachCell((cell, colNumber) => {
          cell.border = thinPinkBorder;
          if (idx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8FA' } };
          }
          if (colNumber >= 6) {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
          }
        });
      });
    }

    ws.addRow([]);

    // 4. Detalle de Gastos
    const gasBannerRowIdx = ws.lastRow!.number + 1;
    ws.mergeCells(`A${gasBannerRowIdx}:H${gasBannerRowIdx}`);
    const gasBanner = ws.getCell(`A${gasBannerRowIdx}`);
    gasBanner.value = `DETALLE DE GASTOS (${reporte.gastosRango.length})`;
    gasBanner.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    gasBanner.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC2185B' } };
    gasBanner.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
    ws.getRow(gasBannerRowIdx).height = 22;

    const gasHeaders = ws.addRow([
      'Fecha',
      'Categoría',
      'Descripción',
      'Método',
      'Moneda Original',
      'Monto Original',
      'Tasa Usada',
      'Equivalente USD',
    ]);
    gasHeaders.height = 20;
    gasHeaders.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF374151' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8BBD0' } };
      cell.border = thinPinkBorder;
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    if (reporte.gastosRango.length === 0) {
      const emptyRow = ws.addRow(['Sin gastos en este período']);
      emptyRow.getCell(1).font = { italic: true, color: { argb: 'FF6B7280' } };
    } else {
      reporte.gastosRango.forEach((g, idx) => {
        const row = ws.addRow([
          g.fecha,
          g.categoria,
          g.descripcion,
          g.metodo_pago,
          g.moneda_original,
          g.monto_original,
          g.tasa_cambio,
          g.monto_usd,
        ]);
        row.getCell(6).numFmt = '#,##0.00';
        row.getCell(7).numFmt = '#,##0.00';
        row.getCell(8).numFmt = '"$"#,##0.00';
        row.eachCell((cell, colNumber) => {
          cell.border = thinPinkBorder;
          if (idx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8FA' } };
          }
          if (colNumber >= 6) {
            cell.alignment = { horizontal: 'right', vertical: 'middle' };
          }
        });
      });
    }

    // 5. Ajuste automático de anchos según contenido máximo (evitando celdas combinadas)
    const minWidths = [22, 18, 32, 18, 17, 17, 15, 18];
    ws.columns.forEach((col, i) => {
      let maxLen = minWidths[i] || 15;
      col.eachCell?.({ includeEmpty: false }, (cell) => {
        if (cell.isMerged) return;
        const val = cell.value != null ? String(cell.value) : '';
        if (val.length + 4 > maxLen) {
          maxLen = Math.min(val.length + 4, 52);
        }
      });
      col.width = maxLen;
    });

    const buffer = await wb.xlsx.writeBuffer();
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Reporte-Dulce-Samantha-${today}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('Archivo Excel (.xlsx) descargado ✨');
  };

  // Descargar archivo PDF real con jsPDF + autoTable
  const handleDownloadPDF = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
    const pageWidth = doc.internal.pageSize.getWidth();

    // Banner Dulce Samantha
    doc.setFillColor(216, 27, 96);
    doc.rect(0, 0, pageWidth, 26, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`${NEGOCIO_NOMBRE.toUpperCase()} — REPORTE FINANCIERO`, 14, 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(
      `WhatsApp: ${NEGOCIO_TELEFONO_LOCAL}   |   Período: ${desde} al ${hasta}   |   Fecha: ${today}`,
      14,
      19
    );

    // Resumen en 3 tarjetas
    const cardW = (pageWidth - 28 - 8) / 3;
    const cards = [
      {
        title: 'DINERO COBRADO',
        usd: formatUSD(reporte.totalCobradoUsd),
        bs: formatBs(reporte.totalCobradoBs),
        border: [16, 185, 129] as [number, number, number],
      },
      {
        title: 'TOTAL GASTOS',
        usd: formatUSD(reporte.totalGastosUsd),
        bs: formatBs(reporte.totalGastosBs),
        border: [225, 29, 72] as [number, number, number],
      },
      {
        title: 'GANANCIA REAL',
        usd: formatUSD(reporte.gananciaUsd),
        bs: formatBs(reporte.gananciaBs),
        border: [216, 27, 96] as [number, number, number],
      },
    ];

    cards.forEach((c, i) => {
      const x = 14 + i * (cardW + 4);
      doc.setFillColor(255, 248, 250);
      doc.setDrawColor(...c.border);
      doc.roundedRect(x, 32, cardW, 20, 2.5, 2.5, 'FD');
      doc.setTextColor(107, 114, 128);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text(c.title, x + 3, 37.5);
      doc.setTextColor(55, 65, 81);
      doc.setFontSize(12);
      doc.text(c.usd, x + 3, 44);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text(c.bs, x + 3, 49);
    });

    // Tabla de Ingresos
    doc.setTextColor(194, 24, 91);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Detalle de Ingresos (${reporte.pagosRango.length})`, 14, 60);

    autoTable(doc, {
      startY: 63,
      head: [['Fecha', 'Enc.', 'Cliente', 'Método', 'Original', 'Tasa', 'USD']],
      body:
        reporte.pagosRango.length > 0
          ? reporte.pagosRango.map((p) => [
              p.fecha,
              `#${p.encargoNum}`,
              p.cliente,
              p.metodo,
              `${p.moneda === 'BS' ? 'Bs.' : '$'} ${p.montoOriginal.toFixed(2)}`,
              p.tasa.toFixed(2),
              formatUSD(p.montoUsd),
            ])
          : [['Sin cobros registrados en este período', '', '', '', '', '', '']],
      headStyles: { fillColor: [216, 27, 96], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: [55, 65, 81] },
      alternateRowStyles: { fillColor: [255, 248, 250] },
      margin: { left: 14, right: 14 },
    });

    const afterIngY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 85;

    // Tabla de Gastos
    doc.setTextColor(194, 24, 91);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(`Detalle de Gastos (${reporte.gastosRango.length})`, 14, afterIngY + 10);

    autoTable(doc, {
      startY: afterIngY + 13,
      head: [['Fecha', 'Categoría', 'Descripción', 'Método', 'Original', 'Tasa', 'USD']],
      body:
        reporte.gastosRango.length > 0
          ? reporte.gastosRango.map((g) => [
              g.fecha,
              g.categoria,
              g.descripcion,
              g.metodo_pago,
              `${g.moneda_original === 'BS' ? 'Bs.' : '$'} ${g.monto_original.toFixed(2)}`,
              g.tasa_cambio.toFixed(2),
              formatUSD(g.monto_usd),
            ])
          : [['Sin gastos registrados en este período', '', '', '', '', '', '']],
      headStyles: { fillColor: [194, 24, 91], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: [55, 65, 81] },
      alternateRowStyles: { fillColor: [255, 248, 250] },
      margin: { left: 14, right: 14 },
    });

    doc.save(`Reporte-Dulce-Samantha-${today}.pdf`);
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
