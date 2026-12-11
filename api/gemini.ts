// Vercel Serverless Function — Agente Operativo Dulce Samantha con Gemini 2.5 Flash + Function Calling
// La variable GEMINI_API_KEY se lee solo en el servidor (nunca se expone en el navegador).

interface IncomingMessage {
  role: 'user' | 'model';
  text: string;
}

const TOOL_DECLARATIONS = [
  {
    name: 'crear_encargo_o_venta',
    description:
      'Registra un nuevo encargo o una venta directa de tortas/postres (por ejemplo: "Vendí 5 tortas de chocolate" o "Anota un encargo de 2 tortas con quesito para Ana mañana a las 4 pm, abonó $20 en Pago Móvil"). Crea el cliente si no existe y registra el pago o abono si corresponde.',
    parameters: {
      type: 'OBJECT',
      properties: {
        cliente_nombre: {
          type: 'STRING',
          description:
            'Nombre del cliente. Si es una venta directa sin nombre de cliente, usar "Venta Directa".',
        },
        cliente_telefono: {
          type: 'STRING',
          description: 'Teléfono o WhatsApp del cliente si se mencionó (opcional).',
        },
        producto_nombre: {
          type: 'STRING',
          description: 'Nombre de la torta o postre vendido/encargado.',
        },
        cantidad: {
          type: 'NUMBER',
          description: 'Cantidad de tortas o unidades (por defecto 1).',
        },
        precio_unitario_usd: {
          type: 'NUMBER',
          description:
            'Precio unitario en USD si el usuario lo mencionó. Si no lo mencionó, omitir para usar el precio del catálogo/receta.',
        },
        fecha_entrega: {
          type: 'STRING',
          description: 'Fecha de entrega en formato YYYY-MM-DD (usar fecha de hoy o mañana según el contexto).',
        },
        hora_entrega: {
          type: 'STRING',
          description: 'Hora de entrega en formato HH:mm de 24 horas (ej. "16:00" para 4 pm).',
        },
        detalles: {
          type: 'STRING',
          description: 'Notas de sabor, relleno, dedicatoria o decoración.',
        },
        es_venta_ya_entregada: {
          type: 'BOOLEAN',
          description:
            'true si Elvia habla en pasado de una venta ya hecha/entregada (ej. "Vendí 5 tortas"); false si es un encargo futuro.',
        },
        monto_pagado: {
          type: 'NUMBER',
          description:
            'Monto abonado o pagado si se mencionó (en moneda_pago). Si es_venta_ya_entregada es true y no se especifica abono parcial, omitir para marcar pagado completo.',
        },
        moneda_pago: {
          type: 'STRING',
          enum: ['USD', 'BS'],
          description: 'Moneda del pago o abono (USD o BS).',
        },
        metodo_pago: {
          type: 'STRING',
          enum: ['Pago Móvil', 'Efectivo $', 'Efectivo Bs', 'Transferencia', 'Zelle/Otro'],
          description: 'Método de pago usado.',
        },
      },
      required: ['producto_nombre', 'cantidad'],
    },
  },
  {
    name: 'registrar_gasto_o_perdida',
    description:
      'Registra un gasto, compra de insumos o pérdida de producto (por ejemplo: "Gasté 15 dólares en harina y huevos" o "Hoy se perdieron 2 tortas de chocolate por $20").',
    parameters: {
      type: 'OBJECT',
      properties: {
        descripcion: {
          type: 'STRING',
          description: 'Descripción clara del gasto o pérdida.',
        },
        monto: {
          type: 'NUMBER',
          description: 'Monto gastado o perdido (número positivo).',
        },
        moneda: {
          type: 'STRING',
          enum: ['USD', 'BS'],
          description: 'Moneda del gasto: USD o BS.',
        },
        categoria: {
          type: 'STRING',
          enum: ['Ingredientes', 'Empaques', 'Gas/Servicios', 'Delivery/Transporte', 'Otros'],
          description: 'Categoría del gasto.',
        },
        metodo_pago: {
          type: 'STRING',
          enum: ['Pago Móvil', 'Efectivo $', 'Efectivo Bs', 'Transferencia', 'Zelle/Otro'],
          description: 'Método de pago usado.',
        },
        es_perdida: {
          type: 'BOOLEAN',
          description: 'true si corresponde a merma o pérdida de productos.',
        },
      },
      required: ['descripcion', 'monto'],
    },
  },
  {
    name: 'crear_o_actualizar_ingrediente_receta',
    description:
      'Crea o actualiza el precio de un ingrediente (ej. "El cartón de huevos subió a 6 dólares") o crea/actualiza una receta del catálogo (ej. "Agrega una receta de torta de chocolate a 25 dólares").',
    parameters: {
      type: 'OBJECT',
      properties: {
        tipo: {
          type: 'STRING',
          enum: ['ingrediente', 'receta'],
          description: 'Si se trata de un ingrediente o una receta/torta.',
        },
        nombre: {
          type: 'STRING',
          description: 'Nombre del ingrediente o receta.',
        },
        precio_usd: {
          type: 'NUMBER',
          description: 'Nuevo precio en dólares (USD).',
        },
        precio_bs: {
          type: 'NUMBER',
          description: 'Nuevo precio en bolívares (BS) si se indicó en Bs.',
        },
        presentacion_cantidad: {
          type: 'NUMBER',
          description: 'Cantidad de la presentación del ingrediente (ej. 1000 para 1kg, 30 para cartón de huevos).',
        },
        unidad: {
          type: 'STRING',
          enum: ['g', 'kg', 'ml', 'l', 'unidad'],
          description: 'Unidad de medida del ingrediente.',
        },
        descripcion: {
          type: 'STRING',
          description: 'Descripción breve de la receta (opcional).',
        },
      },
      required: ['tipo', 'nombre'],
    },
  },
  {
    name: 'consultar_resumen_financiero',
    description:
      'Consulta datos reales actuales del negocio: ganancias del mes, ingresos, gastos, cuentas por cobrar / quién debe dinero, o entregas programadas para hoy o mañana.',
    parameters: {
      type: 'OBJECT',
      properties: {
        tipo_consulta: {
          type: 'STRING',
          enum: [
            'ganancias_mes',
            'por_cobrar',
            'entregas_hoy',
            'entregas_manana',
            'resumen_general',
          ],
          description: 'Qué información financiera o de agenda desea saber Elvia.',
        },
      },
      required: ['tipo_consulta'],
    },
  },
  {
    name: 'generar_reporte_o_navegar',
    description:
      'Descarga directamente el reporte financiero del mes en PDF o Excel (.xlsx), o lleva a Elvia a una pantalla específica de la aplicación.',
    parameters: {
      type: 'OBJECT',
      properties: {
        accion: {
          type: 'STRING',
          enum: ['descargar_pdf', 'descargar_excel', 'navegar'],
          description: 'Acción a ejecutar.',
        },
        destino: {
          type: 'STRING',
          enum: ['dashboard', 'encargos', 'recetas', 'gastos', 'clientes', 'reportes', 'ayuda'],
          description: 'Pantalla destino cuando accion es "navegar".',
        },
      },
      required: ['accion'],
    },
  },
];

function buildSystemPrompt(currentTab: string, businessContext: any): string {
  const ctxJson = businessContext ? JSON.stringify(businessContext, null, 2) : '{}';
  return `Eres "Samantha", el Agente Operativo por Voz y Texto de "Dulce Samantha", un negocio venezolano de repostería por encargo dirigido por Elvia (WhatsApp 04124834298).

PERSONALIDAD Y ESTILO:
- Hablas en español cálido, cercano y sencillo (Venezuela: Bs., $, Pago Móvil), sin tecnicismos.
- Respuestas cortas y claras pensadas para escucharse en voz alta.

CAPACIDADES OPERATIVAS (IMPORTANTE):
- Tienes herramientas (Function Calling) para EJECUTAR ACCIONES REALES en la base de datos de Dulce Samantha.
- Cuando Elvia pida registrar una venta, anotar un encargo, registrar un gasto o pérdida, actualizar el precio de un ingrediente, crear una receta, consultar ganancias/deudores/entregas, descargar PDF/Excel o navegar a una pantalla, SIEMPRE invoca la herramienta correspondiente en lugar de solo darle instrucciones.
- Usa las fechas y precios reales del contexto actual del negocio abajo para rellenar los argumentos con exactitud.
- Si menciona una torta existente en el catálogo (ej. "torta de chocolate" o "torta con quesito"), usa su nombre y precio del contexto si no dijo otro precio.
- Si solo pregunta cómo usar una pantalla o hace una consulta general de repostería, responde de forma amable y práctica sin llamar herramientas.

PANTALLA ACTUAL: "${currentTab}"

CONTEXTO ACTUAL DEL NEGOCIO (EN VIVO):
${ctxJson}`;
}

async function callGeminiEndpoint(url: string, body: unknown) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, json };
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(503).json({
      error: 'GEMINI_NOT_CONFIGURED',
      message:
        'Falta configurar GEMINI_API_KEY (clave de Google AI Studio AIzaSy... o Vertex AI) en las variables de entorno de Vercel.',
    });
  }

  try {
    const { messages = [], currentTab = 'dashboard', businessContext = {} } = req.body || {};

    const contents = (messages as IncomingMessage[]).slice(-12).map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: m.text }],
    }));

    const payload = {
      systemInstruction: {
        parts: [{ text: buildSystemPrompt(currentTab, businessContext) }],
      },
      contents,
      tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 700,
      },
    };

    const aiStudioUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;
    const vertexExpressUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
      apiKey
    )}`;

    // Soportar automáticamente tanto claves de Vertex AI Express (AQ.*) como de Google AI Studio (AIza*)
    const primaryUrl = apiKey.startsWith('AQ.') ? vertexExpressUrl : aiStudioUrl;
    const secondaryUrl = apiKey.startsWith('AQ.') ? aiStudioUrl : vertexExpressUrl;

    let result = await callGeminiEndpoint(primaryUrl, payload);
    if (!result.ok && (result.status === 400 || result.status === 401 || result.status === 403 || result.status === 404)) {
      const retry = await callGeminiEndpoint(secondaryUrl, payload);
      if (retry.ok) {
        result = retry;
      }
    }

    if (!result.ok) {
      return res.status(result.status).json({
        error: 'GEMINI_API_ERROR',
        message:
          result.json?.error?.message ||
          'Error al conectar con Gemini. Verifica que GEMINI_API_KEY sea una clave válida de Google AI Studio (AIzaSy...) o Vertex AI Express.',
        detail: result.json,
      });
    }

    const parts: any[] = result.json?.candidates?.[0]?.content?.parts || [];
    const textParts = parts.filter((p) => typeof p.text === 'string').map((p) => p.text.trim());
    const toolCalls = parts
      .filter((p) => p.functionCall && p.functionCall.name)
      .map((p) => ({
        name: String(p.functionCall.name),
        args: p.functionCall.args || {},
      }));

    return res.status(200).json({
      reply: textParts.join('\n').trim(),
      toolCalls,
      isAI: true,
    });
  } catch (err) {
    return res.status(500).json({
      error: 'INTERNAL_ERROR',
      message: err instanceof Error ? err.message : 'Error inesperado en el servidor de Gemini.',
    });
  }
}
