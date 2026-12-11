import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Moneda, NavTab } from '../types';
import { calcularCostoReceta } from '../utils/calculations';
import {
  formatUSD,
  getTasaActivaValor,
  getTodayISO,
  round2,
} from '../utils/format';
import {
  ActionReceipt,
  askGeminiAssistant,
  AssistantMessage,
  AssistantToolCall,
  buildBusinessContext,
  formatResumenConsulta,
  inferCategoriaGasto,
  inferMetodoPago,
  inferUnidadMedida,
  normalizeText,
} from '../utils/gemini';
import {
  calcularDatosReporte,
  exportReporteExcel,
  exportReportePDF,
} from '../utils/reportExporters';
import { speakFemaleSpanish, stopSpeech } from '../utils/speech';

interface GeminiAssistantProps {
  currentTab: NavTab;
  onNavigate: (tab: NavTab) => void;
}

const QUICK_PROMPTS = [
  '¿Cuánto he ganado este mes?',
  '¿Quién me debe dinero?',
  'Gasté $15 en harina y huevos',
  'Dame el PDF de este mes',
];

const TAB_LABELS: Record<NavTab, string> = {
  dashboard: 'Panel Principal',
  encargos: 'Encargos y Agenda',
  recetas: 'Costos y Recetas',
  gastos: 'Gastos y Compras',
  clientes: 'Clientes y Cobros',
  reportes: 'Reportes y Cierre',
  ayuda: 'Ayuda y Videos',
};

type BrowserSpeechRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onresult: ((ev: any) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const GeminiAssistant: React.FC<GeminiAssistantProps> = ({
  currentTab,
  onNavigate,
}) => {
  const {
    tasas,
    recetas,
    ingredientes,
    clientes,
    encargos,
    gastos,
    saveCliente,
    saveEncargo,
    deleteEncargo,
    saveGasto,
    deleteGasto,
    saveIngrediente,
    deleteIngrediente,
    saveReceta,
    deleteReceta,
    showToast,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');

  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome-agent',
      role: 'model',
      text: '¡Hola Elvia! 🌸 Soy **Samantha**, tu Agente de Dulce Samantha. Puedes hablarme por el micrófono o escribirme: puedo anotar ventas y encargos, registrar gastos, actualizar precios, consultar tus ganancias o descargar tu PDF y Excel.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const voiceSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open, listening, interimTranscript]);

  // Ejecutar herramientas reales invocadas por Gemini sobre Supabase / estado de la app
  const executeToolCall = useCallback(
    async (
      call: AssistantToolCall,
      businessCtx: ReturnType<typeof buildBusinessContext>
    ): Promise<{ spokenText: string; action?: ActionReceipt }> => {
      const tasaActual = getTasaActivaValor(tasas);
      const today = getTodayISO();
      const args = call.args || {};

      // 1. CREAR ENCARGO O VENTA
      if (call.name === 'crear_encargo_o_venta') {
        const prodNombreRaw = String(args.producto_nombre || 'Torta').trim();
        const cantidad = Math.max(1, Number(args.cantidad) || 1);
        const esVenta = Boolean(args.es_venta_ya_entregada);
        const clienteNombre = String(
          args.cliente_nombre || (esVenta ? 'Venta Directa' : 'Cliente')
        ).trim();
        const clienteTel = String(args.cliente_telefono || '').trim();

        // Buscar receta coincidente
        const prodNorm = normalizeText(prodNombreRaw);
        const matchedReceta = recetas.find((r) => {
          const rn = normalizeText(r.nombre);
          return rn.includes(prodNorm) || prodNorm.includes(rn);
        });

        let precioUnitUsd = Number(args.precio_unitario_usd) || 0;
        let costoUnitUsd = 0;
        let nombreFinal = prodNombreRaw;

        if (matchedReceta) {
          const calc = calcularCostoReceta(matchedReceta, ingredientes, 1);
          nombreFinal = matchedReceta.nombre;
          costoUnitUsd = calc.costoTotalUsd;
          if (!(precioUnitUsd > 0)) {
            precioUnitUsd = calc.precioFinalUsd;
          }
        }
        if (!(precioUnitUsd > 0)) {
          precioUnitUsd = 20; // Precio base razonable si no existe receta ni precio
        }

        const totalUsd = round2(precioUnitUsd * cantidad);
        const costoTotalUsd = round2(costoUnitUsd * cantidad);

        // Buscar o crear cliente
        const cliNorm = normalizeText(clienteNombre);
        let cliente = clientes.find((c) => normalizeText(c.nombre) === cliNorm);
        if (!cliente) {
          cliente = clientes.find(
            (c) =>
              normalizeText(c.nombre).includes(cliNorm) ||
              cliNorm.includes(normalizeText(c.nombre))
          );
        }
        if (!cliente) {
          cliente = await saveCliente({
            nombre: clienteNombre,
            telefono: clienteTel,
            direccion: '',
            notas: 'Creado desde Asistente Dulce Samantha',
          });
        }

        const fechaEntrega =
          typeof args.fecha_entrega === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(args.fecha_entrega)
            ? args.fecha_entrega
            : today;
        const horaEntrega =
          typeof args.hora_entrega === 'string' && /^\d{2}:\d{2}$/.test(args.hora_entrega)
            ? args.hora_entrega
            : '14:00';

        // Calcular abono / pago inicial
        const monedaPago: Moneda = args.moneda_pago === 'BS' ? 'BS' : 'USD';
        const metodoPago = inferMetodoPago(args.metodo_pago, monedaPago);
        let abonoInicial = undefined;

        const montoPagadoRaw = Number(args.monto_pagado);
        if (montoPagadoRaw > 0) {
          const montoUsd =
            monedaPago === 'USD' ? round2(montoPagadoRaw) : round2(montoPagadoRaw / tasaActual);
          abonoInicial = {
            fecha: today,
            monto_usd: montoUsd,
            monto_original: round2(montoPagadoRaw),
            moneda_original: monedaPago,
            tasa_cambio: tasaActual,
            tipo_tasa: tasas.tasa_activa,
            metodo_pago: metodoPago,
            referencia: '',
            notas: 'Registrado por Asistente Dulce',
          };
        } else if (esVenta) {
          abonoInicial = {
            fecha: today,
            monto_usd: totalUsd,
            monto_original: totalUsd,
            moneda_original: 'USD' as Moneda,
            tasa_cambio: tasaActual,
            tipo_tasa: tasas.tasa_activa,
            metodo_pago: metodoPago,
            referencia: '',
            notas: 'Venta pagada registrada por Asistente Dulce',
          };
        }

        const created = await saveEncargo(
          {
            cliente_id: cliente.id,
            fecha_entrega: fechaEntrega,
            hora_entrega: horaEntrega,
            estado: esVenta ? 'entregado' : 'pendiente',
            detalles: String(args.detalles || '').trim(),
            foto_referencia_url: '',
            total_usd: totalUsd,
            total_original: totalUsd,
            moneda_original: 'USD',
            tasa_cambio: tasaActual,
            tipo_tasa: tasas.tasa_activa,
            costo_estimado_usd: costoTotalUsd,
          },
          [
            {
              receta_id: matchedReceta?.id ?? null,
              nombre_producto: nombreFinal,
              cantidad,
              escala: 1,
              precio_unitario_usd: precioUnitUsd,
              costo_unitario_usd: costoUnitUsd,
              notas_item: '',
            },
          ],
          abonoInicial
        );

        const pagoTexto = abonoInicial
          ? ` con pago de ${formatUSD(abonoInicial.monto_usd)} (${abonoInicial.metodo_pago})`
          : ' (pendiente de pago)';
        const summary = `${cantidad}x ${nombreFinal} · Cliente: ${cliente.nombre} · Total: ${formatUSD(
          totalUsd
        )}${pagoTexto}`;

        return {
          spokenText: esVenta
            ? `¡Listo Elvia! Ya registré la venta de ${cantidad} ${nombreFinal} por ${formatUSD(
                totalUsd
              )}${pagoTexto}.`
            : `¡Listo Elvia! Ya anoté el encargo #${created.numero_encargo} para ${
                cliente.nombre
              }: ${cantidad} ${nombreFinal} para el ${fechaEntrega}, por ${formatUSD(
                totalUsd
              )}${pagoTexto}.`,
          action: {
            title: esVenta ? 'Venta registrada' : `Encargo #${created.numero_encargo} registrado`,
            summary,
            undo: {
              label: 'Eliminar este registro',
              run: async () => {
                await deleteEncargo(created.id);
              },
            },
          },
        };
      }

      // 2. REGISTRAR GASTO O PÉRDIDA
      if (call.name === 'registrar_gasto_o_perdida') {
        const esPerdida = Boolean(args.es_perdida);
        const rawDesc = String(args.descripcion || 'Gasto registrado').trim();
        const descripcion =
          esPerdida && !normalizeText(rawDesc).startsWith('perdida')
            ? `Pérdida: ${rawDesc}`
            : rawDesc;
        const montoOrig = Math.max(0.01, Number(args.monto) || 0);
        const moneda: Moneda = args.moneda === 'BS' ? 'BS' : 'USD';
        const montoUsd =
          moneda === 'USD' ? round2(montoOrig) : round2(montoOrig / tasaActual);
        const categoria = inferCategoriaGasto(args.categoria, descripcion);
        const metodo = inferMetodoPago(args.metodo_pago, moneda);

        const saved = await saveGasto({
          fecha: today,
          categoria,
          descripcion,
          monto_usd: montoUsd,
          monto_original: round2(montoOrig),
          moneda_original: moneda,
          tasa_cambio: tasaActual,
          tipo_tasa: tasas.tasa_activa,
          metodo_pago: metodo,
          notas: esPerdida ? 'Merma / Pérdida registrada por voz' : 'Registrado por Asistente Dulce',
        });

        return {
          spokenText: `¡Listo Elvia! Registré ${
            esPerdida ? 'la pérdida' : 'el gasto'
          } "${descripcion}" por ${formatUSD(montoUsd)} en la categoría ${categoria}.`,
          action: {
            title: esPerdida ? 'Pérdida registrada' : 'Gasto registrado',
            summary: `${descripcion} · ${formatUSD(montoUsd)} · ${categoria} (${metodo})`,
            undo: {
              label: 'Eliminar gasto',
              run: async () => {
                await deleteGasto(saved.id);
              },
            },
          },
        };
      }

      // 3. CREAR O ACTUALIZAR INGREDIENTE / RECETA
      if (call.name === 'crear_o_actualizar_ingrediente_receta') {
        const tipo = args.tipo === 'receta' ? 'receta' : 'ingrediente';
        const nombre = String(args.nombre || '').trim();
        const precioBs = Number(args.precio_bs) || 0;
        const precioUsdInput = Number(args.precio_usd) || 0;
        const monedaOrig: Moneda = precioBs > 0 && !(precioUsdInput > 0) ? 'BS' : 'USD';
        const precioOrig = monedaOrig === 'BS' ? precioBs : precioUsdInput;
        const precioUsd =
          monedaOrig === 'BS' ? round2(precioBs / tasaActual) : round2(precioUsdInput);

        if (tipo === 'ingrediente') {
          const norm = normalizeText(nombre);
          const existing = ingredientes.find((i) => {
            const n = normalizeText(i.nombre);
            return n === norm || n.includes(norm) || norm.includes(n);
          });

          if (existing) {
            const prevCopy = { ...existing };
            await saveIngrediente({
              ...existing,
              precio_usd: precioUsd > 0 ? precioUsd : existing.precio_usd,
              precio_original: precioOrig > 0 ? precioOrig : existing.precio_original,
              moneda_original: monedaOrig,
              tasa_cambio: tasaActual,
            });
            return {
              spokenText: `¡Actualizado, Elvia! Cambié el precio de ${existing.nombre} a ${formatUSD(
                precioUsd
              )}. Todas tus recetas que lo usan ya se recalcularon solas.`,
              action: {
                title: 'Ingrediente actualizado',
                summary: `${existing.nombre}: ${formatUSD(prevCopy.precio_usd)} → ${formatUSD(
                  precioUsd
                )}`,
                undo: {
                  label: 'Restaurar precio anterior',
                  run: async () => {
                    await saveIngrediente(prevCopy);
                  },
                },
              },
            };
          } else {
            const unidad = inferUnidadMedida(args.unidad, nombre);
            const presentacion =
              Number(args.presentacion_cantidad) ||
              (unidad === 'unidad' ? 1 : unidad === 'kg' || unidad === 'l' ? 1 : 1000);
            const created = await saveIngrediente({
              nombre,
              unidad,
              presentacion_cantidad: presentacion,
              precio_usd: precioUsd > 0 ? precioUsd : 1,
              precio_original: precioOrig > 0 ? precioOrig : 1,
              moneda_original: monedaOrig,
              tasa_cambio: tasaActual,
              notas: 'Creado por Asistente Dulce',
            });
            return {
              spokenText: `¡Listo! Agregué el ingrediente ${created.nombre} (${presentacion} ${unidad}) a ${formatUSD(
                created.precio_usd
              )}.`,
              action: {
                title: 'Ingrediente creado',
                summary: `${created.nombre} (${presentacion} ${unidad}) · ${formatUSD(
                  created.precio_usd
                )}`,
                undo: {
                  label: 'Eliminar ingrediente',
                  run: async () => {
                    await deleteIngrediente(created.id);
                  },
                },
              },
            };
          }
        } else {
          // Receta
          const norm = normalizeText(nombre);
          const existing = recetas.find((r) => {
            const n = normalizeText(r.nombre);
            return n === norm || n.includes(norm) || norm.includes(n);
          });

          if (existing) {
            const prevCopy = { ...existing };
            await saveReceta(
              {
                ...existing,
                usar_precio_manual: precioUsd > 0 ? true : existing.usar_precio_manual,
                precio_venta_manual_usd:
                  precioUsd > 0 ? precioUsd : existing.precio_venta_manual_usd,
              },
              existing.ingredientes
            );
            return {
              spokenText: `¡Listo Elvia! Actualicé la receta ${existing.nombre} a ${formatUSD(
                precioUsd
              )}.`,
              action: {
                title: 'Receta actualizada',
                summary: `${existing.nombre} · Precio: ${formatUSD(precioUsd)}`,
                undo: {
                  label: 'Restaurar receta',
                  run: async () => {
                    await saveReceta(prevCopy, prevCopy.ingredientes);
                  },
                },
              },
            };
          } else {
            const created = await saveReceta(
              {
                nombre,
                descripcion: String(args.descripcion || 'Creada por Asistente Dulce'),
                porciones: '12 porciones',
                tipo_costo_indirecto: 'porcentaje',
                costo_indirecto_valor: 20,
                costo_empaque_usd: 1.5,
                margen_ganancia_pct: 80,
                precio_venta_manual_usd: precioUsd > 0 ? precioUsd : 20,
                usar_precio_manual: true,
                activa: true,
              },
              []
            );
            return {
              spokenText: `¡Listo Elvia! Agregué la receta "${created.nombre}" al catálogo con precio de ${formatUSD(
                created.precio_venta_manual_usd || 20
              )}. Luego puedes añadirle sus ingredientes en Costos y Recetas.`,
              action: {
                title: 'Receta agregada al catálogo',
                summary: `${created.nombre} · ${formatUSD(
                  created.precio_venta_manual_usd || 20
                )}`,
                undo: {
                  label: 'Eliminar receta',
                  run: async () => {
                    await deleteReceta(created.id);
                  },
                },
              },
            };
          }
        }
      }

      // 4. CONSULTAR RESUMEN FINANCIERO
      if (call.name === 'consultar_resumen_financiero') {
        const tipo = String(args.tipo_consulta || 'resumen_general');
        const text = formatResumenConsulta(tipo, businessCtx);
        return {
          spokenText: text,
        };
      }

      // 5. GENERAR REPORTE O NAVEGAR
      if (call.name === 'generar_reporte_o_navegar') {
        const accion = String(args.accion || 'navegar');
        const monthStart = `${today.slice(0, 7)}-01`;

        if (accion === 'descargar_pdf') {
          const rep = calcularDatosReporte(encargos, gastos, clientes, monthStart, today);
          exportReportePDF(rep, monthStart, today);
          return {
            spokenText: `¡Listo Elvia! Ya descargué tu reporte financiero de este mes en PDF.`,
            action: {
              title: 'Reporte PDF descargado',
              summary: `Período ${monthStart} al ${today} · Cobrado: ${formatUSD(
                rep.totalCobradoUsd
              )}`,
            },
          };
        }

        if (accion === 'descargar_excel') {
          const rep = calcularDatosReporte(encargos, gastos, clientes, monthStart, today);
          const ok = await exportReporteExcel(rep, monthStart, today);
          if (!ok) {
            return {
              spokenText:
                'Todavía no hay ingresos ni gastos registrados en este mes para exportar a Excel.',
            };
          }
          return {
            spokenText: `¡Listo Elvia! Ya descargué tu archivo de Excel de este mes bien ordenadito.`,
            action: {
              title: 'Archivo Excel (.xlsx) descargado',
              summary: `Período ${monthStart} al ${today} · Ganancia: ${formatUSD(
                rep.gananciaUsd
              )}`,
            },
          };
        }

        const destino = (args.destino as NavTab) || 'dashboard';
        onNavigate(destino);
        return {
          spokenText: `¡Claro! Te llevo ahora mismo a ${TAB_LABELS[destino] || destino}.`,
          action: {
            title: 'Navegación completada',
            summary: `Pantalla abierta: ${TAB_LABELS[destino] || destino}`,
          },
        };
      }

      return {
        spokenText: 'Listo, operación procesada.',
      };
    },
    [
      tasas,
      recetas,
      ingredientes,
      clientes,
      encargos,
      gastos,
      saveCliente,
      saveEncargo,
      deleteEncargo,
      saveGasto,
      deleteGasto,
      saveIngrediente,
      deleteIngrediente,
      saveReceta,
      deleteReceta,
      onNavigate,
    ]
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || loading) return;

      const userMsg: AssistantMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
      };
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      setInput('');
      setLoading(true);

      try {
        const businessCtx = buildBusinessContext({
          tasas,
          recetas,
          ingredientes,
          clientes,
          encargos,
          gastos,
        });

        const apiHistory = nextHistory.map((m) => ({ role: m.role, text: m.text }));
        const res = await askGeminiAssistant(apiHistory, currentTab, businessCtx);

        let finalReply = res.reply;
        let lastAction: ActionReceipt | undefined = undefined;

        if (res.toolCalls && res.toolCalls.length > 0) {
          const actionReplies: string[] = [];
          for (const call of res.toolCalls) {
            try {
              const execRes = await executeToolCall(call, businessCtx);
              if (execRes.spokenText) actionReplies.push(execRes.spokenText);
              if (execRes.action) lastAction = execRes.action;
            } catch (err) {
              actionReplies.push(
                `Hubo un pequeño problema al ejecutar esa acción: ${
                  err instanceof Error ? err.message : 'intenta de nuevo'
                }.`
              );
            }
          }
          if (actionReplies.length > 0) {
            finalReply = actionReplies.join('\n\n');
          }
        }

        if (!finalReply) {
          finalReply = '¡Listo Elvia! ¿En qué más te puedo ayudar hoy? 🌸';
        }

        const modelMsg: AssistantMessage = {
          id: `m-${Date.now()}`,
          role: 'model',
          text: finalReply,
          action: lastAction,
        };
        setMessages((prev) => [...prev, modelMsg]);

        if (readAloud) {
          speakFemaleSpanish(finalReply, { rate: 0.98, pitch: 1.08 });
        }
      } finally {
        setLoading(false);
      }
    },
    [
      loading,
      messages,
      tasas,
      recetas,
      ingredientes,
      clientes,
      encargos,
      gastos,
      currentTab,
      executeToolCall,
      readAloud,
    ]
  );

  // Mantener ref de sendMessage actualizada para el callback de SpeechRecognition
  const sendMessageRef = useRef(sendMessage);
  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  const autoSendRef = useRef(autoSendVoice);
  useEffect(() => {
    autoSendRef.current = autoSendVoice;
  }, [autoSendVoice]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignorar
    }
    setListening(false);
  }, []);

  const toggleMicrophone = useCallback(() => {
    if (listening) {
      stopListening();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      showToast(
        'Tu navegador no soporta micrófono por voz. Usa Chrome o Edge, o escribe tu mensaje.',
        'info'
      );
      return;
    }

    stopSpeech();
    const recognition = new Ctor();
    recognition.lang = 'es-VE';
    recognition.continuous = false;
    recognition.interimResults = true;

    let finalSpoken = '';

    recognition.onstart = () => {
      setListening(true);
      setInterimTranscript('');
    };

    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalSpoken += `${transcript} `;
        } else {
          interim += transcript;
        }
      }
      const combined = `${finalSpoken}${interim}`.trim();
      setInterimTranscript(combined);
      if (!autoSendRef.current) {
        setInput(combined);
      }
    };

    recognition.onerror = (ev) => {
      setListening(false);
      if (ev?.error === 'not-allowed') {
        showToast('Permite el acceso al micrófono en tu navegador para hablar con Samantha.', 'error');
      }
    };

    recognition.onend = () => {
      setListening(false);
      const textToUse = finalSpoken.trim() || interimTranscript.trim();
      setInterimTranscript('');
      if (textToUse) {
        if (autoSendRef.current) {
          sendMessageRef.current(textToUse);
        } else {
          setInput(textToUse);
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  }, [listening, stopListening, showToast, interimTranscript]);

  const handleUndo = async (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.action?.undo || target.action.undone) return;
    try {
      await target.action.undo.run();
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId && m.action
            ? { ...m, action: { ...m.action, undone: true } }
            : m
        )
      );
      showToast('Acción revertida correctamente ↩️', 'info');
    } catch {
      showToast('No se pudo deshacer la acción.', 'error');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const toggleReadAloud = () => {
    setReadAloud((prev) => {
      const next = !prev;
      if (!next) stopSpeech();
      return next;
    });
  };

  return (
    <>
      {/* Botón flotante */}
      <motion.button
        type="button"
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-40 btn-cherry px-4 py-3 rounded-full shadow-xl flex items-center gap-2 text-xs sm:text-sm font-bold cursor-pointer no-print"
        title="Abrir Agente Operativo Dulce Samantha (Voz y Texto)"
      >
        <Sparkles className="w-4 h-4 animate-pulse" />
        <span>Asistente Dulce</span>
        {voiceSupported && <Mic className="w-4 h-4 opacity-90" />}
      </motion.button>

      {/* Ventana del Agente */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="fixed bottom-36 lg:bottom-22 right-4 lg:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[410px] max-h-[76vh] bg-white rounded-3xl border-2 border-[#F8BBD0] shadow-2xl flex flex-col overflow-hidden no-print"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#E91E63] via-[#D81B60] to-[#C2185B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center shadow-inner">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm leading-tight">Agente Dulce Samantha</h3>
                  <p className="text-[11px] text-pink-100">Habla o escribe · Ejecuta acciones reales ✨</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleReadAloud}
                  className={`p-1.5 rounded-full transition cursor-pointer ${
                    readAloud ? 'bg-white/25 text-white' : 'hover:bg-white/15 text-pink-200'
                  }`}
                  title={readAloud ? 'Silenciar voz del agente' : 'Escuchar respuestas en voz alta'}
                >
                  {readAloud ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopListening();
                    stopSpeech();
                    setOpen(false);
                  }}
                  className="p-1.5 rounded-full hover:bg-white/20 transition cursor-pointer"
                  aria-label="Cerrar asistente"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Mensajes */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gradient-to-b from-[#FFF8FA] to-white">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-gradient-to-br from-[#D81B60] to-[#C2185B] text-white rounded-br-xs shadow-sm'
                        : 'bg-white border border-pink-100 text-[#374151] rounded-bl-xs shadow-xs'
                    }`}
                  >
                    <p>{m.text}</p>

                    {/* Tarjeta verde de Acción Realizada + botón Deshacer */}
                    {m.action && (
                      <div
                        className={`mt-2.5 p-2.5 rounded-xl border text-[11px] space-y-1.5 ${
                          m.action.undone
                            ? 'bg-gray-50 border-gray-200 text-gray-500'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold inline-flex items-center gap-1">
                            <CheckCircle2
                              className={`w-3.5 h-3.5 ${
                                m.action.undone ? 'text-gray-400' : 'text-emerald-600'
                              }`}
                            />
                            {m.action.undone ? 'Acción deshecha' : `Acción realizada: ${m.action.title}`}
                          </span>
                          {m.action.undo && !m.action.undone && (
                            <button
                              type="button"
                              onClick={() => handleUndo(m.id)}
                              className="px-2 py-0.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-100 font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <RotateCcw className="w-3 h-3" /> Deshacer
                            </button>
                          )}
                        </div>
                        <p className={m.action.undone ? 'line-through' : ''}>{m.action.summary}</p>
                      </div>
                    )}

                    {m.role === 'model' && (
                      <button
                        type="button"
                        onClick={() => speakFemaleSpanish(m.text, { rate: 0.98, pitch: 1.08 })}
                        className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#C2185B] hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" /> Escuchar
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {listening && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2.5">
                  <span className="w-3 h-3 rounded-full bg-rose-600 animate-ping shrink-0" />
                  <div className="min-w-0">
                    <p className="font-extrabold">Escuchando... habla tranquila 🎤</p>
                    {interimTranscript && (
                      <p className="text-[11px] text-rose-700 italic truncate mt-0.5">
                        “{interimTranscript}”
                      </p>
                    )}
                  </div>
                </div>
              )}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-pink-100 rounded-2xl px-3.5 py-2.5 text-xs text-[#C2185B] font-semibold">
                    Procesando tu orden... ✨
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Sugerencias rápidas */}
            <div className="px-3 py-2 border-t border-pink-100 bg-white flex gap-1.5 overflow-x-auto">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="px-2.5 py-1 rounded-full bg-[#FFF0F5] border border-pink-200 text-[#C2185B] text-[11px] font-bold whitespace-nowrap hover:bg-pink-100 transition cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Zona de Micrófono grande + Auto-envío + Input */}
            <div className="p-3 border-t border-pink-100 bg-[#FFF8FA]/60 space-y-2">
              {voiceSupported && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={toggleMicrophone}
                    disabled={loading}
                    className={`flex-1 py-2.5 px-4 rounded-2xl font-extrabold text-xs inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-sm ${
                      listening
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-gradient-to-r from-[#FCE4EC] to-[#F8BBD0] text-[#AD1457] hover:brightness-95 border border-[#F48FB1]'
                    }`}
                  >
                    {listening ? (
                      <>
                        <MicOff className="w-4 h-4" /> Detener micrófono
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" /> Tocar para hablarle a Samantha
                      </>
                    )}
                  </button>

                  <label
                    className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#6B7280] cursor-pointer select-none shrink-0"
                    title="Enviar automáticamente cuando termines de hablar"
                  >
                    <input
                      type="checkbox"
                      checked={autoSendVoice}
                      onChange={(e) => setAutoSendVoice(e.target.checked)}
                      className="w-3.5 h-3.5 accent-[#D81B60]"
                    />
                    Auto-enviar
                  </label>
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder='Ej: "Vendí 2 tortas con quesito" o "Gasté $15"'
                  className="flex-1 px-3.5 py-2.5 rounded-2xl border border-pink-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-[#F48FB1]"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="btn-cherry p-2.5 rounded-2xl cursor-pointer disabled:opacity-50"
                  aria-label="Enviar"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
