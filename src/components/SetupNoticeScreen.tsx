import React from 'react';
import { motion } from 'framer-motion';
import { CloudOff, Database, FileCode2, PlayCircle, ShieldCheck } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useApp } from '../context/AppContext';

export const SetupNoticeScreen: React.FC = () => {
  const { enterDemoMode, startMusic } = useApp();

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="card-3d rounded-3xl max-w-2xl w-full p-6 sm:p-8"
      >
        <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left pb-6 border-b border-pink-100">
          <BrandLogo size="lg" />
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 mb-2">
              <CloudOff className="w-3.5 h-3.5" /> Configuración de Supabase pendiente
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
              ¡Bienvenida a Dulce Samantha!
            </h1>
            <p className="text-sm text-[#6B7280] mt-1">
              Falta conectar las variables de entorno de tu base de datos en la nube para iniciar sesión con Supabase.
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-3 text-sm">
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFF8FA] border border-pink-100">
            <Database className="w-5 h-5 text-[#D81B60] shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#374151]">1. Crea tu proyecto en Supabase y ejecuta el SQL</p>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Abre <strong>SQL Editor</strong> en Supabase y ejecuta el archivo{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-pink-200 text-[#C2185B]">
                  supabase_schema.sql
                </code>{' '}
                incluido en el proyecto.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFF8FA] border border-pink-100">
            <FileCode2 className="w-5 h-5 text-[#D81B60] shrink-0 mt-0.5" />
            <div className="w-full">
              <p className="font-bold text-[#374151]">2. Configura tu archivo .env (o Vercel Environment Variables)</p>
              <pre className="mt-2 p-3 rounded-xl bg-[#374151] text-pink-100 text-xs overflow-x-auto">
{`VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-clave-anon-publica`}
              </pre>
            </div>
          </div>

          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-[#FFF8FA] border border-pink-100">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-[#374151]">3. Crea el usuario de Elvia en Authentication → Users</p>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Consulta la guía paso a paso en{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-pink-200 text-[#C2185B]">
                  INSTRUCCIONES_DESPLIEGUE.md
                </code>
                .
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-pink-100 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-[#6B7280]">
            ¿Quieres explorar todo el sistema ahora mismo antes de conectar Supabase?
          </p>
          <button
            type="button"
            onClick={() => {
              startMusic();
              enterDemoMode();
            }}
            className="btn-cherry w-full sm:w-auto px-5 py-3 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <PlayCircle className="w-4 h-4" />
            Explorar en Modo Demo Local
          </button>
        </div>
      </motion.div>
    </div>
  );
};
