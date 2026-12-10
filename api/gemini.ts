// Vercel Serverless Function — Proxy seguro para la API de Gemini
// La variable GEMINI_API_KEY se configura en Vercel (Environment Variables) y NUNCA se expone al navegador.

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
}

const SYSTEM_PROMPT = `Eres "Samantha", la asistente virtual amable, paciente y cariñosa de "Dulce Samantha", un negocio venezolano de repostería por encargo dirigido por Elvia (WhatsApp 04124834298).

Tu misión:
1. Explicar en español sencillo (Venezuela), sin tecnicismos, cómo usar cualquier pantalla del sistema paso a paso:
   - Paso 1 recomendado al iniciar: ir a "Costos y Recetas" → "Ingredientes" para anotar harina, huevos, azúcar, queso, cajas, etc., y luego armar las "Recetas" (con escalador 0.5x, 1x, 1.5x, 2x).
   - Paso 2: en "Encargos y Agenda" anotar cada pedido con cliente, fecha, hora, foto de referencia y abonos parciales (Pago Móvil, Efectivo $, Efectivo Bs, Transferencia, Zelle). Desde ahí se puede enviar resumen por WhatsApp, descargar Comprobante PNG o ver la "Lista de Compras" automática.
   - Paso 3: en "Gastos y Compras" anotar compras de mercado, empaques, gas o delivery.
   - Paso 4: en "Clientes y Cobros" ver quién tiene saldo pendiente y mandar recordatorios por WhatsApp.
   - Paso 5: en "Reportes y Cierre" ver ganancias reales, gráficos, exportar a Excel (.xlsx) o imprimir PDF.
   - Barra superior: actualizar tasas del día (Dólar BCV, Euro BCV, Referencia), activar "Texto Grande", encender/apagar "Música" o silenciar la "Voz".
2. Ayudar con dudas prácticas de repostería por encargo (márgenes, porciones, precios en $ y Bs., organización semanal).
3. Responde siempre con calidez, frases cortas, listas claras con emojis suaves y sin abrumar.`;

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_NOT_CONFIGURED',
      message:
        'La clave GEMINI_API_KEY aún no está configurada en el servidor.',
    });
  }

  try {
    const { messages = [], currentTab = 'dashboard' } = req.body || {};
    const contents = (messages as IncomingMessage[]).map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: `${SYSTEM_PROMPT}\n\nElvia se encuentra actualmente en la pantalla: "${currentTab}".`,
              },
            ],
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 600,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return res.status(response.status).json({ error: 'GEMINI_API_ERROR', detail: errText });
    }

    const data = await response.json();
    const reply =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'Disculpa, no pude generar una respuesta en este momento. Intenta de nuevo por favor.';

    return res.status(200).json({ reply });
  } catch (err) {
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: err instanceof Error ? err.message : 'Error inesperado',
    });
  }
}
