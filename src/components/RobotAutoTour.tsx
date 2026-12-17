import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bot,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavTab } from '../types';
import { speakFemaleAsync, stopSpeech } from '../utils/speech';

interface RobotAutoTourProps {
  onNavigate: (tab: NavTab) => void;
}

interface HighlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface StepContext {
  signal: AbortSignal;
  isMuted: () => boolean;
  waitIfPaused: () => Promise<void>;
  sleep: (ms: number) => Promise<void>;
  navigate: (tab: NavTab) => Promise<void>;
  flyTo: (selector: string) => Promise<HTMLElement | null>;
  clickTarget: (selector: string) => Promise<boolean>;
  typeTarget: (selector: string, text: string, charDelay?: number) => Promise<boolean>;
  speak: (text: string, pauseAfterMs?: number) => Promise<void>;
  closeAnyModal: () => Promise<void>;
}

interface TourScriptStep {
  id: string;
  titulo: string;
  subtitulo: string;
  run: (ctx: StepContext) => Promise<void>;
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function findTourElement(tourId: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${tourId}"]`);
}

async function waitForTourElement(
  tourId: string,
  signal: AbortSignal,
  timeoutMs = 3500
): Promise<HTMLElement | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (signal.aborted) return null;
    const el = findTourElement(tourId);
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return el;
    }
    await new Promise((r) => window.setTimeout(r, 100));
  }
  return findTourElement(tourId);
}

const SCRIPT: TourScriptStep[] = [
  {
    id: 'bienvenida',
    titulo: 'Bienvenida a Dulce Samantha',
    subtitulo:
      'Hola Elvia, siéntate tranquila y no toques nada. Voy a enseñarte paso a paso cómo funciona tu sistema de Dulce Samantha sin modificar ninguno de tus datos reales.',
    run: async (ctx) => {
      await ctx.closeAnyModal();
      await ctx.navigate('dashboard');
      await ctx.flyTo('btn-robot-guide');
      await ctx.speak(
        'Hola Elvia, siéntate tranquila y no toques nada. Voy a enseñarte paso a paso cómo funciona tu sistema de Dulce Samantha. Todo lo que haré es una demostración segura, tus datos reales están protegidos.'
      );
    },
  },
  {
    id: 'tasas',
    titulo: 'Actualizar Dólar y Euro del día',
    subtitulo:
      'Aquí arriba siempre tienes las tasas del día. Al presionar "Actualizar tasas hoy", el sistema trae el Dólar BCV y el Euro BCV automáticamente.',
    run: async (ctx) => {
      await ctx.flyTo('rates-widget');
      const speechPromise = ctx.speak(
        'Aquí arriba siempre tienes las tasas del día: Dólar BCV, Euro y tu tasa de referencia. Mira cómo al presionar Actualizar tasas hoy, el sistema busca el valor oficial automáticamente.'
      );
      await ctx.sleep(900);
      await ctx.clickTarget('btn-update-rates');
      await speechPromise;
    },
  },
  {
    id: 'texto-grande',
    titulo: 'Botón Texto Grande',
    subtitulo:
      'Si en algún momento quieres leer más grande y cómodo, solo toca "Texto Grande" y todas las letras y botones crecen al instante.',
    run: async (ctx) => {
      await ctx.flyTo('btn-texto-grande');
      const speechPromise = ctx.speak(
        'Si algún día quieres ver las letras y botones más grandes, solo toca Texto Grande aquí arriba. Mira qué cómodo se ve, y si lo tocas de nuevo vuelve a su tamaño normal.'
      );
      await ctx.sleep(1000);
      await ctx.clickTarget('btn-texto-grande');
      await ctx.sleep(1800);
      await ctx.clickTarget('btn-texto-grande');
      await speechPromise;
    },
  },
  {
    id: 'dashboard',
    titulo: 'Panel Principal (Dashboard)',
    subtitulo:
      'En el Panel Principal ves de un vistazo cuánto dinero cobraste, tus gastos, tu ganancia neta real, tus cuentas por cobrar y tus próximas entregas.',
    run: async (ctx) => {
      await ctx.navigate('dashboard');
      await ctx.flyTo('dashboard-cards');
      await ctx.speak(
        'En el Panel Principal ves tus cuatro números importantes del mes: ingresos cobrados, total de gastos, ganancia neta real y cuentas por cobrar.'
      );
      await ctx.flyTo('dashboard-entregas');
      await ctx.speak(
        'Y justo debajo aparecen tus Próximas Entregas ordenadas en Hoy, Mañana y Esta semana, para que nunca se te olvide ninguna torta.'
      );
    },
  },
  {
    id: 'recetas-ingrediente',
    titulo: 'Costos y Recetas: Agregar Ingrediente',
    subtitulo:
      'En Ingredientes ya tienes 20 insumos base listos. Mira cómo se agrega uno nuevo escribiendo su nombre, presentación y precio.',
    run: async (ctx) => {
      await ctx.navigate('recetas');
      await ctx.clickTarget('tab-ingredientes');
      await ctx.speak(
        'Ahora vamos a Costos y Recetas. En la pestaña Ingredientes ya tienes veinte insumos básicos como harina, huevos, azúcar y queso. Vamos a agregar fresas frescas para que veas lo fácil que es.'
      );
      await ctx.clickTarget('btn-nuevo-receta-o-ing');
      await ctx.sleep(350);
      await ctx.typeTarget('ing-nombre', 'Fresas frescas', 55);
      await ctx.typeTarget('ing-presentacion', '500', 70);
      await ctx.typeTarget('ing-precio', '3.50', 70);
      await ctx.speak(
        'Escribimos Fresas frescas, quinientos gramos y tres dólares con cincuenta. Si mañana sube de precio, solo lo cambias aquí y todas tus tortas se actualizan solas.'
      );
      await ctx.clickTarget('ing-guardar');
      await ctx.sleep(600);
    },
  },
  {
    id: 'recetas-escalador',
    titulo: 'Recetas y Escalador Rápido (2x)',
    subtitulo:
      'En Recetas ves el costo real de tu Torta con Quesito y tu ganancia. Con el escalador 2x calculas al instante el doble de ingredientes y precio.',
    run: async (ctx) => {
      await ctx.clickTarget('tab-recetas');
      await ctx.sleep(350);
      await ctx.flyTo('receta-card-first');
      await ctx.speak(
        'Aquí en Recetas tienes tu Torta con Quesito con el costo de producción, el precio de venta y tu ganancia neta exacta en dólares y bolívares.'
      );
      await ctx.flyTo('receta-scale-2x');
      await ctx.clickTarget('receta-scale-2x');
      await ctx.speak(
        'Mira qué maravilla: al tocar dos equis, todos los ingredientes, el costo y el precio se duplican al instante sin tener que crear otra receta.'
      );
    },
  },
  {
    id: 'encargos-crear',
    titulo: 'Encargos: Anotar un Pedido en Vivo',
    subtitulo:
      'Entramos a Encargos y tocamos "+ Nuevo Encargo". Llenamos cliente, teléfono, torta y los detalles de decoración.',
    run: async (ctx) => {
      await ctx.navigate('encargos');
      await ctx.sleep(300);
      await ctx.clickTarget('btn-nuevo-encargo');
      await ctx.sleep(400);
      if (!findTourElement('order-cliente-nombre')) {
        await ctx.clickTarget('order-toggle-nuevo-cliente');
        await ctx.sleep(250);
      }
      await ctx.speak(
        'Ahora vamos a anotar un encargo real. Escribimos el nombre del cliente, su número de WhatsApp y las notas de la decoración.'
      );
      await ctx.typeTarget('order-cliente-nombre', 'Carmen Sofía Díaz', 50);
      await ctx.typeTarget('order-cliente-tel', '04125551122', 55);
      await ctx.typeTarget(
        'order-detalles',
        'Torta con quesito, lazo rosado y dedicatoria Feliz Cumpleaños.',
        35
      );
      await ctx.sleep(400);
      await ctx.clickTarget('order-guardar');
      await ctx.speak('¡Listo! Presionamos Guardar Encargo y el pedido queda agendado con su ganancia estimada.');
    },
  },
  {
    id: 'encargos-abonos',
    titulo: 'Encargos: Registrar un Abono en Pago Móvil',
    subtitulo:
      'Tocamos "Abonos" en el pedido para anotar un pago parcial en Pago Móvil. El sistema calcula automáticamente cuánto falta por cobrar.',
    run: async (ctx) => {
      await ctx.sleep(300);
      await ctx.clickTarget('order-btn-abonos');
      await ctx.sleep(400);
      await ctx.typeTarget('pago-monto', '650', 75);
      await ctx.speak(
        'Si el cliente te transfiere un abono por Pago Móvil en bolívares, solo escribes el monto aquí. El sistema guarda la tasa exacta de hoy y calcula cuánto queda pendiente.'
      );
      await ctx.clickTarget('pago-guardar');
      await ctx.sleep(700);
      await ctx.clickTarget('modal-close');
      await ctx.sleep(350);
    },
  },
  {
    id: 'encargos-whatsapp-png',
    titulo: 'Enviar WhatsApp y Comprobante PNG',
    subtitulo:
      'Desde cada encargo puedes abrir WhatsApp con el mensaje ya escrito o descargar un Comprobante visual en imagen PNG con tu logo.',
    run: async (ctx) => {
      await ctx.flyTo('order-btn-whatsapp');
      await ctx.speak(
        'Con el botón verde de WhatsApp se abre el chat del cliente con el mensaje ya redactado y firmado por Dulce Samantha.'
      );
      await ctx.flyTo('order-btn-comprobante');
      await ctx.speak(
        'Y con Comprobante PNG descargas una tarjetica visual preciosa con tu logo, total, abonado y saldo pendiente lista para enviar.'
      );
    },
  },
  {
    id: 'encargos-agenda-compras',
    titulo: 'Vista Agenda y Lista de Compras Automática',
    subtitulo:
      'La pestaña Agenda ordena tus pedidos por día de entrega, y Lista de Compras suma automáticamente los ingredientes que necesitas comprar.',
    run: async (ctx) => {
      await ctx.clickTarget('encargos-tab-agenda');
      await ctx.speak(
        'En la pestaña Agenda ves tus entregas agrupadas ordenadamente por fecha.'
      );
      await ctx.clickTarget('encargos-tab-compras');
      await ctx.speak(
        'Y en Lista de Compras, el sistema suma automáticamente todos los ingredientes de los encargos pendientes para que vayas al mercado sin olvidar nada.'
      );
    },
  },
  {
    id: 'gastos',
    titulo: 'Control de Gastos y Compras',
    subtitulo:
      'En Gastos anotas tus compras de ingredientes, empaques o delivery en segundos, guardando siempre la tasa exacta de ese día.',
    run: async (ctx) => {
      await ctx.navigate('gastos');
      await ctx.sleep(300);
      await ctx.clickTarget('btn-nuevo-gasto');
      await ctx.sleep(400);
      await ctx.typeTarget('gasto-desc', 'Compra de huevos y harina', 48);
      await ctx.typeTarget('gasto-monto', '520', 70);
      await ctx.speak(
        'En Gastos y Compras anotas lo que gastas en ingredientes, cajas o delivery en bolívares o dólares. Guardamos el gasto y el sistema lo clasifica solo por categoría.'
      );
      await ctx.clickTarget('gasto-guardar');
      await ctx.sleep(500);
    },
  },
  {
    id: 'clientes',
    titulo: 'Clientes y Cuentas por Cobrar',
    subtitulo:
      'En Clientes tienes tu directorio y la pestaña "Por Cobrar" para ver en un toque quién tiene saldo pendiente y enviar recordatorio por WhatsApp.',
    run: async (ctx) => {
      await ctx.navigate('clientes');
      await ctx.sleep(300);
      await ctx.clickTarget('clientes-tab-por-cobrar');
      await ctx.speak(
        'En Clientes y Cobros puedes tocar Por Cobrar para ver exactamente quién te debe saldo pendiente y enviarle un recordatorio amable por WhatsApp con un solo clic.'
      );
    },
  },
  {
    id: 'reportes-resumen',
    titulo: 'Reportes y Cierre Financiero',
    subtitulo:
      'En Reportes ves tu dinero cobrado, gastos, ganancia real en mano, cuánto entró por Pago Móvil o efectivo y tus gráficas mensuales.',
    run: async (ctx) => {
      await ctx.navigate('reportes');
      await ctx.sleep(350);
      await ctx.flyTo('reportes-resumen');
      await ctx.speak(
        'Aquí en Reportes y Cierre tienes el resumen real de tu negocio: dinero cobrado menos gastos igual a tu ganancia neta real.'
      );
      await ctx.flyTo('reportes-metodos');
      await ctx.speak(
        'Debajo ves exactamente cuánto entró por Pago Móvil, efectivo en dólares, efectivo en bolívares, transferencias o Zelle.'
      );
    },
  },
  {
    id: 'reportes-export',
    titulo: 'Exportar Excel, Descargar PDF e Imprimir',
    subtitulo:
      'Tienes tres botones independientes: Exportar Excel con diseño bonito, Descargar PDF directo e Imprimir en hoja limpia.',
    run: async (ctx) => {
      await ctx.flyTo('reportes-btn-excel');
      await ctx.speak(
        'Con Exportar Excel descargas una hoja de cálculo profesional con los colores de Dulce Samantha y todas las columnas ordenadas.'
      );
      await ctx.flyTo('reportes-btn-pdf');
      await ctx.speak('Con Descargar PDF guardas el reporte directo en tu celular o laptop.');
      await ctx.flyTo('reportes-btn-print');
      await ctx.speak('Y con Imprimir puedes sacarlo en papel sin menús ni botones.');
    },
  },
  {
    id: 'ayuda-cierre',
    titulo: 'Ayuda, Videos y Despedida',
    subtitulo:
      'En Ayuda y Videos tienes preguntas frecuentes, tutoriales y siempre puedes volver a presionar "Guía con Robot" cuando quieras repasar.',
    run: async (ctx) => {
      await ctx.navigate('ayuda');
      await ctx.sleep(300);
      await ctx.flyTo('ayuda-header');
      await ctx.speak(
        'Por último, aquí en Ayuda y Videos tienes preguntas frecuentes y videotutoriales. ¡Listo Elvia! Ya conoces todo tu sistema de Dulce Samantha. Ahora devuelvo tus datos intactos y el control es todo tuyo. ¡Mucho éxito con tus tortas!'
      );
    },
  },
];

export const RobotAutoTour: React.FC<RobotAutoTourProps> = ({ onNavigate }) => {
  const { robotTourActive, stopRobotTour, showToast } = useApp();

  const [stepIndex, setStepIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [repeatCounter, setRepeatCounter] = useState(0);

  const [cursorPos, setCursorPos] = useState({ x: 180, y: 120 });
  const [highlightRect, setHighlightRect] = useState<HighlightRect | null>(null);
  const [clickWaveId, setClickWaveId] = useState(0);
  const [liveSubtitle, setLiveSubtitle] = useState('');

  const pausedRef = useRef(false);
  const mutedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    mutedRef.current = muted;
    if (muted) stopSpeech();
  }, [muted]);

  // Bloquear teclado accidental durante el modo piloto automático
  useEffect(() => {
    if (!robotTourActive) return;
    const blockKeys = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener('keydown', blockKeys, true);
    return () => window.removeEventListener('keydown', blockKeys, true);
  }, [robotTourActive]);

  // Reiniciar al paso 0 cada vez que se enciende la guía
  useEffect(() => {
    if (robotTourActive) {
      setStepIndex(0);
      setPaused(false);
      setHighlightRect(null);
      setLiveSubtitle(SCRIPT[0].subtitulo);
      setCursorPos({
        x: Math.min(window.innerWidth / 2, 420),
        y: 120,
      });
    } else {
      abortRef.current?.abort();
      stopSpeech();
      setHighlightRect(null);
    }
  }, [robotTourActive]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    stopSpeech();
    setHighlightRect(null);
    stopRobotTour();
    onNavigate('dashboard');
    showToast('Guía con Robot finalizada · Tus datos reales están intactos ✨', 'info');
  }, [stopRobotTour, onNavigate, showToast]);

  // Ejecutar el paso actual
  useEffect(() => {
    if (!robotTourActive) return;
    const step = SCRIPT[stepIndex];
    if (!step) {
      handleStop();
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    setLiveSubtitle(step.subtitulo);

    const waitIfPaused = async () => {
      while (pausedRef.current && !signal.aborted) {
        await new Promise((r) => window.setTimeout(r, 120));
      }
    };

    const sleep = async (ms: number) => {
      const end = Date.now() + ms;
      while (Date.now() < end && !signal.aborted) {
        await waitIfPaused();
        await new Promise((r) => window.setTimeout(r, Math.min(80, Math.max(20, end - Date.now()))));
      }
    };

    const closeAnyModal = async () => {
      const closeBtn = findTourElement('modal-close');
      if (closeBtn) {
        closeBtn.click();
        await sleep(250);
      }
    };

    const navigate = async (tab: NavTab) => {
      if (signal.aborted) return;
      onNavigate(tab);
      await sleep(320);
    };

    const flyTo = async (tourId: string): Promise<HTMLElement | null> => {
      if (signal.aborted) return null;
      await waitIfPaused();
      const el = await waitForTourElement(tourId, signal);
      if (!el || signal.aborted) return null;

      el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      await sleep(380);
      if (signal.aborted) return null;

      const rect = el.getBoundingClientRect();
      setHighlightRect({
        top: Math.max(4, rect.top - 5),
        left: Math.max(4, rect.left - 5),
        width: rect.width + 10,
        height: rect.height + 10,
      });
      setCursorPos({
        x: Math.min(window.innerWidth - 40, Math.max(20, rect.left + rect.width * 0.55)),
        y: Math.min(window.innerHeight - 130, Math.max(20, rect.top + rect.height * 0.55)),
      });
      await sleep(480);
      return el;
    };

    const clickTarget = async (tourId: string): Promise<boolean> => {
      const el = await flyTo(tourId);
      if (!el || signal.aborted) return false;
      await waitIfPaused();
      setClickWaveId((n) => n + 1);
      await sleep(220);
      if (signal.aborted) return false;
      el.click();
      await sleep(260);
      return true;
    };

    const typeTarget = async (
      tourId: string,
      text: string,
      charDelay = 45
    ): Promise<boolean> => {
      const el = await flyTo(tourId);
      if (!el || signal.aborted) return false;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;

      el.focus();
      setNativeValue(el, '');
      await sleep(160);

      let acc = '';
      for (const ch of text) {
        if (signal.aborted) return false;
        await waitIfPaused();
        acc += ch;
        setNativeValue(el, acc);
        await sleep(charDelay);
      }
      return true;
    };

    const speak = async (text: string, pauseAfterMs = 1000) => {
      if (signal.aborted) return;
      await waitIfPaused();
      setLiveSubtitle(text);
      await speakFemaleAsync(text, {
        muted: mutedRef.current,
        signal,
        pauseAfterMs,
        rate: 0.95,
        pitch: 1.05,
      });
      await waitIfPaused();
    };

    let active = true;
    step
      .run({
        signal,
        isMuted: () => mutedRef.current,
        waitIfPaused,
        sleep,
        navigate,
        flyTo,
        clickTarget,
        typeTarget,
        speak,
        closeAnyModal,
      })
      .then(() => {
        if (!active || signal.aborted) return;
        if (stepIndex + 1 < SCRIPT.length) {
          setStepIndex((i) => i + 1);
        } else {
          handleStop();
        }
      })
      .catch(() => {
        // Ignorar errores al abortar
      });

    return () => {
      active = false;
      controller.abort();
      stopSpeech();
    };
  }, [robotTourActive, stepIndex, repeatCounter, onNavigate, handleStop]);

  if (!robotTourActive) return null;

  const currentStep = SCRIPT[stepIndex] || SCRIPT[0];
  const progressPct = Math.round(((stepIndex + 1) / SCRIPT.length) * 100);

  const handleTogglePause = () => {
    setPaused((p) => {
      const next = !p;
      if (next) {
        stopSpeech();
      } else {
        // Al reanudar, repetir la locución del paso actual para que nunca pierda el hilo
        setRepeatCounter((c) => c + 1);
      }
      return next;
    });
  };

  return (
    <div className="no-print">
      {/* 1. Capa transparente que bloquea clics accidentales mientras el robot trabaja */}
      <div
        className="fixed inset-0 z-[80] bg-[#374151]/10 cursor-not-allowed"
        style={{ pointerEvents: 'all' }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        aria-label="Demostración en curso: pantalla bloqueada temporalmente"
      />

      {/* 2. Resaltado luminoso del elemento activo */}
      <AnimatePresence>
        {highlightRect && (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{
              opacity: 1,
              scale: 1,
              top: highlightRect.top,
              left: highlightRect.left,
              width: highlightRect.width,
              height: highlightRect.height,
            }}
            exit={{ opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
            className="fixed z-[82] pointer-events-none rounded-2xl border-3 border-[#D81B60] shadow-[0_0_0_6px_rgba(244,143,177,0.38),0_0_24px_rgba(216,27,96,0.35)]"
          />
        )}
      </AnimatePresence>

      {/* 3. Robotito tierno + puntero virtual + onda de clic */}
      <motion.div
        animate={{ x: cursorPos.x, y: cursorPos.y }}
        transition={{ type: 'spring', stiffness: 140, damping: 20, mass: 0.7 }}
        className="fixed top-0 left-0 z-[90] pointer-events-none"
      >
        {/* Onda expansiva al hacer clic */}
        <AnimatePresence>
          {clickWaveId > 0 && (
            <motion.span
              key={clickWaveId}
              initial={{ scale: 0.3, opacity: 0.95 }}
              animate={{ scale: 2.8, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: 'easeOut' }}
              className="absolute -top-4 -left-4 w-8 h-8 rounded-full border-4 border-[#D81B60] bg-pink-300/30"
            />
          )}
        </AnimatePresence>

        {/* Puntero de mouse virtual */}
        <svg
          width="28"
          height="28"
          viewBox="0 0 28 28"
          className="drop-shadow-lg -translate-x-1 -translate-y-1"
        >
          <path
            d="M4 3L23 13.5L14.8 15.8L11.5 24L4 3Z"
            fill="#D81B60"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </svg>

        {/* Avatar del robotito de Dulce Samantha */}
        <motion.div
          animate={{ y: [0, -4, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          className="ml-4 -mt-1 flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-[#D81B60] to-[#EC407A] text-white shadow-xl border-2 border-white"
        >
          <div className="w-7 h-7 rounded-xl bg-white/25 flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div className="leading-tight pr-1">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-pink-100">
              Robot Guía
            </p>
            <p className="text-xs font-bold whitespace-nowrap">{currentStep.titulo}</p>
          </div>
        </motion.div>
      </motion.div>

      {/* 4. Barra flotante inferior de control y subtítulos (interactiva) */}
      <motion.div
        initial={{ y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 90, opacity: 0 }}
        className="fixed bottom-3 inset-x-3 sm:inset-x-6 lg:left-1/2 lg:-translate-x-1/2 lg:w-full lg:max-w-4xl z-[95] bg-white/97 backdrop-blur-md rounded-3xl border-2 border-[#F48FB1] shadow-2xl overflow-hidden"
        style={{ pointerEvents: 'all' }}
      >
        {/* Progreso superior */}
        <div className="h-1.5 bg-pink-100">
          <div
            className="h-full bg-gradient-to-r from-[#F48FB1] via-[#D81B60] to-[#AD1457] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="p-3.5 sm:p-4 space-y-2.5">
          {/* Fila superior: estado + badge seguridad */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#D81B60] text-white text-xs font-extrabold">
                Paso {stepIndex + 1} de {SCRIPT.length}
              </span>
              <span className="text-xs font-extrabold text-[#374151]">
                {currentStep.titulo}
              </span>
              {paused && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                  Pausado
                </span>
              )}
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" /> Simulación segura · Datos reales protegidos
            </span>
          </div>

          {/* Subtítulo grande y claro */}
          <p className="text-sm sm:text-base font-semibold text-[#374151] leading-snug bg-[#FFF8FA] border border-pink-100 rounded-2xl px-3.5 py-2.5">
            “{liveSubtitle}”
          </p>

          {/* Botones de control */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={stepIndex === 0}
                onClick={() => {
                  setPaused(false);
                  setStepIndex((i) => Math.max(0, i - 1));
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#FFF0F5] text-[#C2185B] hover:bg-pink-100 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Anterior
              </button>

              <button
                type="button"
                onClick={handleTogglePause}
                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-[#D81B60] text-white hover:bg-[#C2185B] inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                {paused ? (
                  <>
                    <Play className="w-4 h-4" /> Reanudar
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" /> Pausar
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  setRepeatCounter((c) => c + 1);
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-pink-200 text-[#374151] hover:bg-pink-50 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Repetir paso
              </button>

              <button
                type="button"
                disabled={stepIndex >= SCRIPT.length - 1}
                onClick={() => {
                  setPaused(false);
                  setStepIndex((i) => Math.min(SCRIPT.length - 1, i + 1));
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#FFF0F5] text-[#C2185B] hover:bg-pink-100 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                Siguiente <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-pink-200 text-[#374151] hover:bg-pink-50 inline-flex items-center gap-1 cursor-pointer"
                title={muted ? 'Activar voz de locutora' : 'Silenciar voz'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-rose-600" /> : <Volume2 className="w-4 h-4 text-[#D81B60]" />}
                <span className="hidden sm:inline">{muted ? 'Sin voz' : 'Voz ON'}</span>
              </button>

              <button
                type="button"
                onClick={handleStop}
                className="px-3.5 py-2 rounded-xl text-xs font-extrabold bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Square className="w-3.5 h-3.5 fill-current" /> Detener Guía
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
