import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Lock, LogIn, Mail, Sparkles } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useApp } from '../context/AppContext';
import { NEGOCIO_TELEFONO_LOCAL } from '../utils/format';

export const LoginScreen: React.FC = () => {
  const { signIn, startMusic } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    startMusic();
    setError('');
    setLoading(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Credenciales incorrectas.';
      setError(
        msg.toLowerCase().includes('invalid')
          ? 'Correo o contraseña incorrectos. Verifica e intenta de nuevo.'
          : msg
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="card-3d rounded-3xl w-full max-w-md p-7 sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="xl" className="mb-4" />
          <h1 className="font-display text-3xl font-bold text-[#374151]">Dulce Samantha</h1>
          <p className="text-sm text-[#6B7280] mt-1">
            Sistema de Repostería por Encargo · {NEGOCIO_TELEFONO_LOCAL}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1.5">
              Correo electrónico autorizado
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#F48FB1] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="elvia@dulcesamantha.com"
                className="w-full pl-10 pr-4 py-3 rounded-2xl border border-pink-200 bg-[#FFF8FA]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F48FB1] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1.5">Contraseña</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#F48FB1] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPass ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-11 py-3 rounded-2xl border border-pink-200 bg-[#FFF8FA]/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F48FB1] text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#6B7280] hover:text-[#D81B60] cursor-pointer"
                tabIndex={-1}
              >
                {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full btn-cherry py-3.5 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <LogIn className="w-4 h-4" />
            {loading ? 'Ingresando...' : 'Entrar al sistema'}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-pink-100 flex items-center justify-center gap-1.5 text-xs text-[#6B7280]">
          <Sparkles className="w-3.5 h-3.5 text-[#D81B60]" />
          <span>Acceso privado para Elvia y familiares autorizados</span>
        </div>
      </motion.div>
    </div>
  );
};
