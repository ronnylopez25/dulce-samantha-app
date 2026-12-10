import { TipoTasa, ConfiguracionTasas } from '../types';

export const NEGOCIO_NOMBRE = 'Dulce Samantha';
export const NEGOCIO_TELEFONO_LOCAL = '04124834298';
export const NEGOCIO_TELEFONO_INTL = '584124834298';

export function formatUSD(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `$${safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatBs(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `Bs. ${safe.toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatNumber(amount: number, decimals = 2): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return safe.toLocaleString('es-VE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function round4(val: number): number {
  return Math.round((val + Number.EPSILON) * 10000) / 10000;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatFechaCorta(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-VE', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
}

export function formatFechaLarga(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-VE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatHora12h(hora24: string): string {
  if (!hora24) return '';
  const [hStr, mStr] = hora24.split(':');
  const h = Number(hStr);
  const m = mStr ?? '00';
  if (Number.isNaN(h)) return hora24;
  const suffix = h >= 12 ? 'p.m.' : 'a.m.';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${suffix}`;
}

export function getMonthKey(isoDate: string): string {
  return (isoDate || '').slice(0, 7); // YYYY-MM
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const date = new Date(y, m - 1, 1);
  const label = date.toLocaleDateString('es-VE', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function getTasaActivaValor(tasas: ConfiguracionTasas): number {
  switch (tasas.tasa_activa) {
    case 'bcv_eur':
      return tasas.tasa_bcv_eur > 0 ? tasas.tasa_bcv_eur : tasas.tasa_bcv_usd;
    case 'referencia':
      return tasas.tasa_referencia > 0 ? tasas.tasa_referencia : tasas.tasa_bcv_usd;
    case 'bcv_usd':
    default:
      return tasas.tasa_bcv_usd > 0 ? tasas.tasa_bcv_usd : 1;
  }
}

export function getTipoTasaLabel(tipo: TipoTasa | string): string {
  switch (tipo) {
    case 'bcv_usd':
      return 'Dólar BCV';
    case 'bcv_eur':
      return 'Euro BCV';
    case 'referencia':
      return 'Referencia';
    default:
      return tipo || 'BCV';
  }
}
