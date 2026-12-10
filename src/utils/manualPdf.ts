import jsPDF from 'jspdf';
import { NEGOCIO_NOMBRE, NEGOCIO_TELEFONO_LOCAL } from './format';

interface ManualSection {
  title: string;
  items: string[];
}

const MANUAL_SECTIONS: ManualSection[] = [
  {
    title: '1. PRIMEROS PASOS Y TASAS DEL DÍA',
    items: [
      'Al abrir la aplicación verás el Tour de Bienvenida y la barra superior con las tasas del día (Dólar BCV, Euro BCV y Referencia).',
      'Presiona "Actualizar tasas hoy" para traer el valor oficial automáticamente, o tócalo para editarlo manualmente.',
      'Regla contable segura: cambiar la tasa hoy NUNCA altera los pedidos, abonos ni gastos registrados en días anteriores.',
      'En la barra superior también tienes: "Guía con Robot" (recorrido automático), "Música" (encender/apagar), "Voz" (silenciar locutora) y "Texto Grande" (letras y botones más grandes).',
    ],
  },
  {
    title: '2. COSTOS Y RECETAS (SIN INVENTARIO ESTRICTO)',
    items: [
      'En la pestaña "Ingredientes" ya tienes 20 insumos esenciales de repostería con precios estimados (harina, huevos, azúcar, queso, mantequilla, cacao, cajas, bases, etc.).',
      'Si un ingrediente sube o baja de precio, solo editas ese precio una vez y todas las recetas que lo usan se actualizan solas.',
      'En "Recetas / Catálogo" creas cada torta, agregas sus ingredientes, costos indirectos (gas/luz/mano de obra) y margen de ganancia.',
      'Usa el Escalador Rápido (0.5x, 1x, 1.5x, 2x) para saber al instante cuánto cuesta hacer media torta o el doble sin duplicar recetas.',
    ],
  },
  {
    title: '3. ENCARGOS, ABONOS, WHATSAPP Y COMPROBANTE PNG',
    items: [
      'En "Encargos y Agenda" presiona "+ Nuevo Encargo", elige o crea el cliente allí mismo, indica fecha/hora de entrega, torta y detalles de decoración.',
      'Puedes subir una foto de referencia de la torta para tener siempre visible el diseño que pidió el cliente.',
      'Usa el botón "Abonos" para registrar pagos parciales en Bolívares o Dólares (Pago Móvil, Efectivo $, Efectivo Bs, Transferencia, Zelle). El sistema calcula automáticamente el saldo pendiente.',
      'Pulsa "WhatsApp" para enviar el resumen firmado por Dulce Samantha, o "Comprobante PNG" para descargar una tarjetica visual elegante lista para compartir.',
      'En la pestaña "Lista de Compras" elige un rango de fechas (ej. Próximos 7 días) y el sistema sumará automáticamente los ingredientes de tus encargos activos.',
    ],
  },
  {
    title: '4. GASTOS, CLIENTES Y CUENTAS POR COBRAR',
    items: [
      'En "Gastos y Compras" registra compras de mercado, empaques, gas o delivery en segundos, en Bs. o $.',
      'En "Clientes y Cobros" consulta tu directorio, historial de pedidos y usa la pestaña "Por Cobrar" para ver quién tiene saldo pendiente y enviar recordatorios por WhatsApp.',
    ],
  },
  {
    title: '5. REPORTES, EXCEL (.XLSX), PDF E IMPRESIÓN',
    items: [
      'En "Reportes y Cierre" elige Hoy, Últimos 7 días, Este Mes o fechas personalizadas.',
      'Visualiza tus Ingresos Cobrados, Gastos, Ganancia Real en Mano, desglose por método de pago y gráficas.',
      'Tienes 3 botones independientes: "Exportar Excel" (archivo .xlsx con diseño profesional), "Descargar PDF" e "Imprimir" (hoja limpia sin menús).',
    ],
  },
  {
    title: '6. GUÍA CON ROBOT, ASISTENTE DULCE E INSTALACIÓN EN CELULAR',
    items: [
      'Presiona "Guía con Robot" en cualquier momento para ver una demostración automática paso a paso sin modificar tus datos reales.',
      'Usa el botón flotante "Asistente Dulce" (abajo a la derecha) para hacer preguntas; te responderá por escrito y en voz alta.',
      'Para instalar en celular sin APK: en Android (Chrome) menú ⋮ -> "Instalar aplicación". En iPhone (Safari) Compartir -> "Agregar a pantalla de inicio".',
    ],
  },
];

export function downloadManualPDF(): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const maxTextWidth = pageWidth - margin * 2;

  // Portada / Banner superior
  doc.setFillColor(216, 27, 96);
  doc.rect(0, 0, pageWidth, 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(`MANUAL DE INSTRUCCIONES — ${NEGOCIO_NOMBRE.toUpperCase()}`, margin, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(
    `Sistema Administrativo de Repostería por Encargo  |  WhatsApp: ${NEGOCIO_TELEFONO_LOCAL}`,
    margin,
    22
  );

  let y = 40;

  MANUAL_SECTIONS.forEach((section) => {
    if (y > pageHeight - 36) {
      doc.addPage();
      y = 18;
    }

    // Título de sección
    doc.setFillColor(252, 228, 236);
    doc.roundedRect(margin, y - 5, maxTextWidth, 8, 2, 2, 'F');
    doc.setTextColor(194, 24, 91);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(section.title, margin + 3, y + 0.5);
    y += 8;

    doc.setTextColor(55, 65, 81);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);

    section.items.forEach((item) => {
      const lines = doc.splitTextToSize(`• ${item}`, maxTextWidth - 4);
      if (y + lines.length * 4.5 > pageHeight - 16) {
        doc.addPage();
        y = 18;
      }
      doc.text(lines, margin + 2, y);
      y += lines.length * 4.5 + 2;
    });

    y += 4;
  });

  // Pie de página
  doc.setFontSize(8.5);
  doc.setTextColor(107, 114, 128);
  doc.text(
    `${NEGOCIO_NOMBRE} · ${NEGOCIO_TELEFONO_LOCAL} · Guía práctica para Elvia y familiares autorizados`,
    margin,
    pageHeight - 10
  );

  doc.save('Manual-de-Instrucciones-Dulce-Samantha.pdf');
}
