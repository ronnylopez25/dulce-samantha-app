import { Cliente, Encargo } from '../types';
import { calcularResumenEncargo, ItemListaCompras } from './calculations';
import {
  formatBs,
  formatFechaLarga,
  formatHora12h,
  formatNumber,
  formatUSD,
  NEGOCIO_NOMBRE,
  NEGOCIO_TELEFONO_INTL,
  NEGOCIO_TELEFONO_LOCAL,
} from './format';

export function normalizarTelefonoVenezuela(telefono: string): string {
  const digits = (telefono || '').replace(/\D/g, '');
  if (!digits) return NEGOCIO_TELEFONO_INTL;
  if (digits.startsWith('58') && digits.length >= 12) return digits;
  if (digits.startsWith('0') && digits.length === 11) return `58${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('4')) return `58${digits}`;
  return digits;
}

export function generarEnlaceWhatsApp(telefono: string, mensaje: string): string {
  const numero = normalizarTelefonoVenezuela(telefono);
  return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

export function mensajeResumenEncargo(
  encargo: Encargo,
  cliente: Cliente | undefined,
  tasaActual: number
): string {
  const resumen = calcularResumenEncargo(encargo);
  const tasa = tasaActual > 0 ? tasaActual : encargo.tasa_cambio || 1;
  const listaProductos = (encargo.items || [])
    .map((item) => {
      const escalaTxt = item.escala && item.escala !== 1 ? ` (${item.escala}x)` : '';
      return `• ${item.cantidad}x ${item.nombre_producto}${escalaTxt} — ${formatUSD(
        item.precio_unitario_usd * item.cantidad
      )}`;
    })
    .join('\n');

  const estadoPagoTexto = resumen.estaPagado
    ? '✅ *¡Pedido pagado en su totalidad!* Gracias por tu confianza.'
    : `📌 *Saldo pendiente:* ${formatUSD(resumen.saldoPendienteUsd)} (aprox. ${formatBs(
        resumen.saldoPendienteUsd * tasa
      )} a tasa ${formatNumber(tasa)})`;

  const lines = [
    `🎂 *${NEGOCIO_NOMBRE}* ✨`,
    `¡Hola${cliente?.nombre ? ` ${cliente.nombre}` : ''}! Te compartimos el resumen de tu encargo #${encargo.numero_encargo}:`,
    '',
    `📅 *Entrega:* ${formatFechaLarga(encargo.fecha_entrega)}`,
    `⏰ *Hora estimada:* ${formatHora12h(encargo.hora_entrega)}`,
    '',
    `🍰 *Detalle del pedido:*`,
    listaProductos || '• Pedido personalizado',
  ];

  if (encargo.detalles?.trim()) {
    lines.push('', `📝 *Notas / Decoración:* ${encargo.detalles.trim()}`);
  }

  lines.push(
    '',
    `💰 *Total:* ${formatUSD(resumen.totalUsd)}`,
    `💳 *Abonado:* ${formatUSD(resumen.totalPagadoUsd)}`,
    estadoPagoTexto,
    '',
    `Cualquier detalle estamos a tu orden 💗`,
    `*${NEGOCIO_NOMBRE}* · WhatsApp: ${NEGOCIO_TELEFONO_LOCAL}`
  );

  return lines.join('\n');
}

export function mensajeRecordatorioCobro(
  cliente: Cliente,
  encargosConSaldo: Encargo[],
  tasaActual: number
): string {
  const totalPendienteUsd = encargosConSaldo.reduce(
    (acc, e) => acc + calcularResumenEncargo(e).saldoPendienteUsd,
    0
  );

  const detalle = encargosConSaldo
    .map((e) => {
      const r = calcularResumenEncargo(e);
      const productos = e.items.map((i) => i.nombre_producto).join(', ') || 'Encargo';
      return `• Pedido #${e.numero_encargo} (${productos}) — Pendiente: ${formatUSD(
        r.saldoPendienteUsd
      )}`;
    })
    .join('\n');

  return [
    `💗 *${NEGOCIO_NOMBRE}* 🎂`,
    `¡Hola ${cliente.nombre}! Esperamos que estés muy bien.`,
    `Te escribimos con mucho cariño para recordarte el saldo pendiente de tu(s) encargo(s):`,
    '',
    detalle,
    '',
    `💰 *Total pendiente:* ${formatUSD(totalPendienteUsd)} (${formatBs(
      totalPendienteUsd * tasaActual
    )} a tasa ${formatNumber(tasaActual)})`,
    '',
    `Cuando realices el pago, por favor envíanos el capture por aquí. ¡Muchas gracias! 🌸`,
    `*${NEGOCIO_NOMBRE}* · ${NEGOCIO_TELEFONO_LOCAL}`,
  ].join('\n');
}

export function mensajeListaCompras(
  items: ItemListaCompras[],
  compradosIds: Set<string>,
  fechaInicio: string,
  fechaFin: string,
  tasaActual: number
): string {
  const pendientes = items.filter((i) => !compradosIds.has(i.ingredienteId));
  const lista = pendientes.length > 0 ? pendientes : items;
  const totalUsd = lista.reduce((acc, i) => acc + i.costoEstimadoUsd, 0);

  const lineas = lista.map(
    (item) =>
      `⬜ *${item.nombre}:* ${formatNumber(item.cantidadTotal)} ${item.unidad} (~${formatUSD(
        item.costoEstimadoUsd
      )})`
  );

  return [
    `🛒 *Lista de Compras — ${NEGOCIO_NOMBRE}*`,
    `📅 Para encargos del ${fechaInicio} al ${fechaFin}`,
    '',
    ...lineas,
    '',
    `💵 *Presupuesto estimado:* ${formatUSD(totalUsd)} (${formatBs(totalUsd * tasaActual)})`,
  ].join('\n');
}
