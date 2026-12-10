export interface ResultadoTasasAPI {
  tasa_bcv_usd: number;
  tasa_bcv_eur: number;
  tasa_referencia?: number;
  fuente: string;
  actualizado_en: string;
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(id);
  }
}

interface DolarApiItem {
  fuente?: string;
  nombre?: string;
  promedio?: number;
  precio?: number;
  compra?: number;
  venta?: number;
}

function extractPromedio(item: DolarApiItem | undefined): number | null {
  if (!item) return null;
  const val = item.promedio ?? item.precio ?? item.venta ?? item.compra;
  return typeof val === 'number' && val > 0 ? Math.round(val * 10000) / 10000 : null;
}

export async function consultarTasasVenezuela(): Promise<ResultadoTasasAPI> {
  let bcvUsd: number | null = null;
  let bcvEur: number | null = null;
  let paraleloRef: number | null = null;
  let fuente = 've.dolarapi.com';

  // 1. Consultar Dólares
  try {
    const data = (await fetchJsonWithTimeout('https://ve.dolarapi.com/v1/dolares')) as DolarApiItem[];
    if (Array.isArray(data)) {
      const oficial = data.find(
        (d) =>
          (d.fuente || '').toLowerCase() === 'oficial' ||
          (d.nombre || '').toLowerCase().includes('oficial') ||
          (d.nombre || '').toLowerCase().includes('bcv')
      );
      const paralelo = data.find(
        (d) =>
          (d.fuente || '').toLowerCase() === 'paralelo' ||
          (d.nombre || '').toLowerCase().includes('paralelo')
      );
      bcvUsd = extractPromedio(oficial) ?? extractPromedio(data[0]);
      paraleloRef = extractPromedio(paralelo);
    }
  } catch {
    try {
      const oficial = (await fetchJsonWithTimeout(
        'https://ve.dolarapi.com/v1/dolares/oficial'
      )) as DolarApiItem;
      bcvUsd = extractPromedio(oficial);
    } catch {
      // Fallback manejado abajo
    }
  }

  // 2. Consultar Euros
  try {
    const data = (await fetchJsonWithTimeout('https://ve.dolarapi.com/v1/euros')) as DolarApiItem[];
    if (Array.isArray(data)) {
      const oficial = data.find(
        (d) =>
          (d.fuente || '').toLowerCase() === 'oficial' ||
          (d.nombre || '').toLowerCase().includes('oficial') ||
          (d.nombre || '').toLowerCase().includes('bcv')
      );
      bcvEur = extractPromedio(oficial) ?? extractPromedio(data[0]);
    }
  } catch {
    try {
      const oficial = (await fetchJsonWithTimeout(
        'https://ve.dolarapi.com/v1/euros/oficial'
      )) as DolarApiItem;
      bcvEur = extractPromedio(oficial);
    } catch {
      // Si el euro no respondió pero el dólar sí, estimar relación aproximada 1.08
      if (bcvUsd) {
        bcvEur = Math.round(bcvUsd * 1.08 * 100) / 100;
        fuente = 've.dolarapi.com (Euro est.)';
      }
    }
  }

  if (!bcvUsd) {
    throw new Error(
      'No se pudo conectar con la API de tasas en este momento. Puedes editar los valores manualmente.'
    );
  }

  return {
    tasa_bcv_usd: bcvUsd,
    tasa_bcv_eur: bcvEur ?? Math.round(bcvUsd * 1.08 * 100) / 100,
    tasa_referencia: paraleloRef ?? bcvUsd,
    fuente,
    actualizado_en: new Date().toISOString(),
  };
}
