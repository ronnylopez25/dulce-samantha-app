import { NavTab } from '../types';

export interface AssistantMessage {
  role: 'user' | 'model';
  text: string;
}

const LOCAL_FALLBACK_GUIDES: { keywords: string[]; reply: string }[] = [
  {
    keywords: ['empiezo', 'comienzo', 'primero', 'usar', 'nuevo', 'pasos'],
    reply:
      '¡Con mucho gusto, Elvia! 🌸 El orden más fácil es:\n\n1️⃣ **Costos y Recetas:** primero anota tus ingredientes (harina, huevos, queso, azúcar) y arma tus tortas.\n2️⃣ **Encargos y Agenda:** anota cada pedido nuevo con su fecha de entrega y abono.\n3️⃣ **Reportes y Cierre:** al final de la semana o mes miras cuánto cobraste, cuánto gastaste y tu ganancia real.',
  },
  {
    keywords: ['encargo', 'pedido', 'abono', 'comprobante', 'whatsapp'],
    reply:
      'Para anotar un pedido 🎂:\n\n1. Ve a **Encargos** y toca **+ Nuevo Encargo**.\n2. Elige el cliente (o créalo allí mismo en segundos).\n3. Selecciona la torta, la fecha, hora y si quieres sube la foto de referencia.\n4. Luego toca **Abonos** para ir sumando pagos en $ o Bs., o pulsa **Comprobante PNG** para descargar la tarjetica bonita y mandarla por WhatsApp.',
  },
  {
    keywords: ['receta', 'costo', 'precio', 'ingrediente', 'escala'],
    reply:
      'En **Costos y Recetas** 🧁:\n\n• En **Ingredientes** anotas el precio de lo que compras (ej. cartón de 30 huevos).\n• En **Recetas** armas tu torta y el sistema calcula el costo y tu ganancia.\n• Si mañana sube un ingrediente, solo cambias ese precio una vez y todas tus tortas se actualizan solas.\n• También puedes usar los botones **0.5x, 1x, 1.5x, 2x** para calcular media torta o el doble al instante.',
  },
  {
    keywords: ['excel', 'pdf', 'reporte', 'ganancia', 'cierre'],
    reply:
      'En **Reportes y Cierre** 📊 puedes elegir Hoy, Últimos 7 días, Este Mes o fechas personalizadas.\n\nVerás cuánto entró por Pago Móvil, Efectivo $, etc. Pulsa **Exportar Excel (.xlsx)** para descargar tu archivo bien ordenado en columnas, o **Imprimir / PDF** para guardarlo limpio.',
  },
  {
    keywords: ['dolar', 'tasa', 'bcv', 'euro', 'bolivar'],
    reply:
      'Arriba en la barra superior siempre tienes el widget de tasas 💵. Toca **"Actualizar tasas hoy"** para traer el Dólar BCV y Euro BCV automáticamente, o tócalo para escribir una tasa manual. ¡Tranquila! Cambiar la tasa hoy nunca daña tus pedidos ni gastos de días anteriores.',
  },
];

function getOfflineFallback(userText: string): string {
  const lower = userText.toLowerCase();
  for (const item of LOCAL_FALLBACK_GUIDES) {
    if (item.keywords.some((k) => lower.includes(k))) {
      return item.reply;
    }
  }
  return (
    '¡Aquí estoy para ayudarte! 💗\n\n' +
    'Puedo guiarte sobre **por dónde empezar**, **cómo anotar encargos y abonos**, **calcular recetas**, **tasa BCV** o **exportar a Excel (.xlsx)**.\n\n' +
    '*(Nota: para respuestas libres con Inteligencia Artificial de Gemini, configura `GEMINI_API_KEY` en Vercel o Supabase según `INSTRUCCIONES_DESPLIEGUE.md`.)*'
  );
}

export async function askGeminiAssistant(
  messages: AssistantMessage[],
  currentTab: NavTab
): Promise<{ reply: string; isAI: boolean }> {
  const endpoint =
    (import.meta.env.VITE_GEMINI_PROXY_URL as string | undefined)?.trim() || '/api/gemini';

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, currentTab }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data?.reply) {
        return { reply: data.reply, isAI: true };
      }
    }
  } catch {
    // Fallback a guía local si no hay backend /api/gemini en dev
  }

  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.text || '';
  return { reply: getOfflineFallback(lastUser), isAI: false };
}
