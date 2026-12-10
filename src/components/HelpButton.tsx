import React, { useState } from 'react';
import { HelpCircle, Sparkles } from 'lucide-react';
import { Modal } from './Modal';

export interface HelpStep {
  emoji: string;
  titulo: string;
  detalle: string;
}

interface HelpButtonProps {
  pantalla: string;
  pasos: HelpStep[];
  consejo?: string;
}

export const HelpButton: React.FC<HelpButtonProps> = ({ pantalla, pasos, consejo }) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white border border-[#F8BBD0] text-[#C2185B] hover:bg-[#FFF0F5] shadow-xs transition cursor-pointer no-print"
      >
        <HelpCircle className="w-4 h-4" />
        <span>¿Cómo se usa esta pantalla?</span>
      </button>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={`Guía rápida: ${pantalla}`}
        subtitle="Explicado en pasos sencillos para tu día a día"
        maxWidth="md"
      >
        <div className="space-y-3">
          {pasos.map((paso, idx) => (
            <div
              key={idx}
              className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-[#FFF8FA] border border-pink-100"
            >
              <div className="w-10 h-10 rounded-2xl bg-white border border-pink-200 flex items-center justify-center text-xl shrink-0 shadow-xs">
                {paso.emoji}
              </div>
              <div>
                <p className="font-bold text-sm text-[#374151]">
                  {idx + 1}. {paso.titulo}
                </p>
                <p className="text-xs text-[#6B7280] mt-0.5 leading-relaxed">{paso.detalle}</p>
              </div>
            </div>
          ))}

          {consejo && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Tip práctico:</strong> {consejo}
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setOpen(false)}
            className="w-full btn-cherry py-3 rounded-2xl font-semibold text-sm cursor-pointer mt-2"
          >
            ¡Entendido, gracias!
          </button>
        </div>
      </Modal>
    </>
  );
};
