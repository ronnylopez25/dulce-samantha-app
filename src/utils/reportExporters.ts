import ExcelJS from 'exceljs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Cliente, Encargo, Gasto, MetodoPago, METODOS_PAGO } from '../types';
import {
  formatBs,
  formatUSD,
  getTodayISO,
  NEGOCIO_NOMBRE,
  NEGOCIO_TELEFONO_LOCAL,
  round2,
} from './format';

export interface PagoReporteRow {
  fecha: string;
  encargoNum: number;
  cliente: string;
  metodo: MetodoPago;
  moneda: string;
  montoOriginal: number;
  tasa: number;
  montoUsd: number;
  montoBs: number;
}

export interface DatosReporte {
  pagosRango: PagoReporteRow[];
  gastosRango: Gasto[];
  totalCobradoUsd: number;
  totalCobradoBs: number;
  totalGastosUsd: number;
  totalGastosBs: number;
  gananciaUsd: number;
  gananciaBs: number;
  metodos: { metodo: MetodoPago; usd: number; bs: number; count: number }[];
  topProductos: { nombre: string; cantidad: number; ventasUsd: number }[];
}

export function calcularDatosReporte(
  encargos: Encargo[],
  gastos: Gasto[],
  clientes: Cliente[],
  desde: string,
  hasta: string
): DatosReporte {
  const clientesMap = new Map(clientes.map((c) => [c.id, c]));
  const pagosRango: PagoReporteRow[] = [];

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

  const prodMap = new Map<string, { nombre: string; cantidad: number; ventasUsd: number }>();
  encargos
    .filter(
      (e) => e.estado !== 'cancelado' && e.fecha_entrega >= desde && e.fecha_entrega <= hasta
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
}

export async function exportReporteExcel(
  reporte: DatosReporte,
  desde: string,
  hasta: string
): Promise<boolean> {
  if (reporte.pagosRango.length === 0 && reporte.gastosRango.length === 0) {
    return false;
  }

  const today = getTodayISO();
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
  return true;
}

export function exportReportePDF(
  reporte: DatosReporte,
  desde: string,
  hasta: string
): void {
  const today = getTodayISO();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();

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

  const afterIngY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 85;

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
}
