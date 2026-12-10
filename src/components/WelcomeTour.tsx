import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Bot, Check, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavTab } from '../types';
import { BrandLogo } from './BrandLogo';

interface WelcomeTourProps {
  onNavigate: (tab: NavTab) => void;
}

interface TourStep {
  emoji: string;
  titulo: string;
  descripcion: string;
  consejo: string;
  tab?: NavTab;
}

const STEPS: TourStep[] = [
  {
    emoji: '🎂',
    titulo: '¡Bienvenida a Dulce Samantha!',
    descripcion:
      'Este sistema fue hecho con mucho cariño para que sea súper fácil de usar. En 3 pasos sencillos tendrás todo tu negocio organizado desde el celular o la laptop.',
    consejo: 'Si alguna vez tienes dudas, toca el botón "Asistente Dulce" abajo a la derecha.',
    tab: 'dashboard',
  },
  {
    emoji: '🧁',
    titulo: 'Paso 1: Primero carga tus Recetas',
    descripcion:
      'Empieza en "Costos y Recetas" anotando tus ingredientes (harina, huevos, queso, azúcar) y arma tus tortas. Así sabrás exactamente cuánto cuesta hacer cada una y cuánto ganas.',
    consejo:
      'Si sube un ingrediente en el mercado, lo cambias una sola vez y todas tus tortas se actualizan solas.',
    tab: 'recetas',
  },
  {
    emoji: '📋',
    titulo: 'Paso 2: Anota tus Encargos y Abonos',
    descripcion:
      'En "Encargos" anotas el cliente, la fecha de entrega, la foto de la torta y los pagos o abonos (en $ o Bs.). Desde ahí envías el resumen por WhatsApp o descargas un Comprobante en imagen.',
    consejo:
      'En la pestaña "Lista de Compras" el sistema suma solito los ingredientes que necesitas para la semana.',
    tab: 'encargos',
  },
  {
    emoji: '📊',
    titulo: 'Paso 3: Revisa tus Ganancias reales',
    descripcion:
      'Anota tus compras en "Gastos" y luego entra a "Reportes" para ver cuánto cobraste, cuánto gastaste y tu ganancia neta. Puedes descargar tu archivo Excel (.xlsx) o imprimir en PDF.',
    consejo:
      'Arriba siempre puedes actualizar el Dólar BCV en 1 clic, encender la música de fondo o activar el Texto Grande.',
    tab: 'reportes',
  },
];

export const WelcomeTour: React.FC<WelcomeTourProps> = ({ onNavigate }) => {
  const {
    showTour,
    finishTour,
    startRobotTour,
    tourNoAuto,
    setTourNoAuto,
    ensureMusicPlaying,
  } = useApp();
  const [stepIndex, setStepIndex] = useState(0);

  if (!showTour) return null;

  const current = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;

  const goTo = (nextIdx: number) => {
    ensureMusicPlaying();
    setStepIndex(nextIdx);
    const targetTab = STEPS[nextIdx]?.tab;
    if (targetTab) onNavigate(targetTab);
  };

  const handleClose = () => {
    ensureMusicPlaying();
    setStepIndex(0);
    onNavigate('dashboard');
    finishTour();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-[#374151]/55 backdrop-blur-xs"
          onClick={handleClose}
        />

        <motion.div
          key={stepIndex}
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.96 }}
          transition={{ type: 'spring', damping: 24, stiffness: 300 }}
          className="relative z-10 w-full max-w-md bg-white rounded-3xl border-2 border-[#F8BBD0] shadow-2xl overflow-hidden"
        >
          {/* Barra de progreso superior */}
          <div className="h-1.5 bg-pink-100">
            <div
              className="h-full bg-gradient-to-r from-[#F48FB1] to-[#D81B60] transition-all duration-300"
              style={{ width: `${((stepIndex + 1) / STEPS.length) * 100}%` }}
            />
          </div>

          <div className="p-6 text-center relative">
            <button
              type="button"
              onClick={handleClose}
              className="absolute top-4 right-4 p-2 rounded-full text-[#6B7280] hover:bg-pink-50 hover:text-[#D81B60] cursor-pointer"
              aria-label="Cerrar guía"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex justify-center mb-4">
              {stepIndex === 0 ? (
                <BrandLogo size="lg" />
              ) : (
                <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-[#FFF0F5] to-[#F8BBD0] border border-pink-200 flex items-center justify-center text-3xl shadow-sm">
                  {current.emoji}
                </div>
              )}
            </div>

            <span className="inline-block px-3 py-1 rounded-full bg-pink-50 text-[#C2185B] text-[11px] font-extrabold mb-2">
              Paso {stepIndex + 1} de {STEPS.length}
            </span>

            <h2 className="font-display text-2xl font-bold text-[#374151]">{current.titulo}</h2>

            <p className="mt-2.5 text-sm text-[#6B7280] leading-relaxed">{current.descripcion}</p>

            <div className="mt-4 p-3 rounded-2xl bg-[#FFF8FA] border border-pink-100 text-xs text-[#374151] flex items-start gap-2 text-left">
              <Sparkles className="w-4 h-4 text-[#D81B60] shrink-0 mt-0.5" />
              <span>{current.consejo}</span>
            </div>

            {/* Puntos indicadores */}
            <div className="flex items-center justify-center gap-1.5 mt-5">
              {STEPS.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goTo(i)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    i === stepIndex ? 'w-6 bg-[#D81B60]' : 'w-2 bg-pink-200'
                  }`}
                  aria-label={`Ir al paso ${i + 1}`}
                />
              ))}
            </div>

            {/* Botón destacado para iniciar la Guía Automática con Robot */}
            <button
              type="button"
              onClick={() => {
                ensureMusicPlaying();
                finishTour();
                startRobotTour();
              }}
              className="mt-4 w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-[#FFF0F5] to-[#FCE4EC] border border-[#F48FB1] text-[#C2185B] hover:from-[#FCE4EC] hover:to-[#F8BBD0] text-xs font-extrabold inline-flex items-center justify-center gap-2 transition cursor-pointer shadow-xs"
            >
              <Bot className="w-4 h-4" /> Ver Guía Automática con Robot (sin manos) ✨
            </button>

            {/* Botones */}
            <div className="mt-6 flex items-center justify-between gap-2">
              {stepIndex > 0 ? (
                <button
                  type="button"
                  onClick={() => goTo(stepIndex - 1)}
                  className="px-4 py-2.5 rounded-2xl text-xs font-bold text-[#6B7280] hover:bg-gray-100 inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> Anterior
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2.5 rounded-2xl text-xs font-bold text-[#6B7280] hover:bg-gray-100 cursor-pointer"
                >
                  Saltar
                </button>
              )}

              {isLast ? (
                <button
                  type="button"
                  onClick={handleClose}
                  className="btn-cherry px-6 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" /> ¡Empezar a usar!
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => goTo(stepIndex + 1)}
                  className="btn-cherry px-5 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  Siguiente <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Casilla discreta opcional */}
            <label className="mt-4 pt-3 border-t border-pink-100 flex items-center justify-center gap-2 text-[11px] text-[#6B7280] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={tourNoAuto}
                onChange={(e) => setTourNoAuto(e.target.checked)}
                className="w-3.5 h-3.5 accent-[#D81B60] rounded cursor-pointer"
              />
              <span>No volver a mostrar automáticamente al entrar</span>
            </label>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
