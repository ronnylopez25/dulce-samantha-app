import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Send, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { NavTab } from '../types';
import { askGeminiAssistant, AssistantMessage } from '../utils/gemini';
import { speakFemaleSpanish, stopSpeech } from '../utils/speech';

interface GeminiAssistantProps {
  currentTab: NavTab;
}

const QUICK_PROMPTS = [
  '¿Por dónde empiezo?',
  '¿Cómo anoto un encargo y abono?',
  '¿Cómo calculo el precio de una torta?',
  '¿Cómo exporto a Excel?',
];

export const GeminiAssistant: React.FC<GeminiAssistantProps> = ({ currentTab }) => {
  const [open, setOpen] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      role: 'model',
      text: '¡Hola Elvia! 🌸 Soy **Samantha**, tu asistente de repostería. Pregúntame lo que necesites sobre cómo usar cualquier pantalla o sobre tus tortas y precios.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const nextMessages: AssistantMessage[] = [...messages, { role: 'user', text: trimmed }];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const { reply } = await askGeminiAssistant(nextMessages, currentTab);
      setMessages((prev) => [...prev, { role: 'model', text: reply }]);
      if (readAloud) {
        speakFemaleSpanish(reply, { rate: 1.0, pitch: 1.15 });
      }
    } finally {
      setLoading(false);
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
        title="Abrir Asistente Dulce Samantha"
      >
        <Sparkles className="w-4 h-4 animate-pulse" />
        <span>Asistente Dulce</span>
      </motion.button>

      {/* Ventana de chat */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="fixed bottom-36 lg:bottom-22 right-4 lg:right-6 z-50 w-[calc(100vw-2rem)] sm:w-96 max-h-[72vh] bg-white rounded-3xl border-2 border-[#F8BBD0] shadow-2xl flex flex-col overflow-hidden no-print"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-gradient-to-r from-[#E91E63] via-[#D81B60] to-[#C2185B] text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center shadow-inner">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm leading-tight">Asistente Dulce Samantha</h3>
                  <p className="text-[11px] text-pink-100">Te responde y te lee en voz alta ✨</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={toggleReadAloud}
                  className={`p-1.5 rounded-full transition cursor-pointer ${
                    readAloud ? 'bg-white/25 text-white' : 'hover:bg-white/15 text-pink-200'
                  }`}
                  title={readAloud ? 'Silenciar voz del asistente' : 'Escuchar respuestas en voz alta'}
                >
                  {readAloud ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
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
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                      m.role === 'user'
                        ? 'bg-gradient-to-br from-[#D81B60] to-[#C2185B] text-white rounded-br-xs shadow-sm'
                        : 'bg-white border border-pink-100 text-[#374151] rounded-bl-xs shadow-xs'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.role === 'model' && (
                      <button
                        type="button"
                        onClick={() => speakFemaleSpanish(m.text, { rate: 1.0, pitch: 1.15 })}
                        className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[#C2185B] hover:underline cursor-pointer"
                      >
                        <Volume2 className="w-3 h-3" /> Escuchar
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-pink-100 rounded-2xl px-3.5 py-2.5 text-xs text-[#C2185B] font-semibold">
                    Pensando... ✨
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

            {/* Input */}
            <form
              onSubmit={handleSubmit}
              className="p-3 border-t border-pink-100 bg-white flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escribe tu duda aquí..."
                className="flex-1 px-3.5 py-2 rounded-2xl border border-pink-200 bg-[#FFF8FA] text-xs focus:outline-none focus:ring-2 focus:ring-[#F48FB1]"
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
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
