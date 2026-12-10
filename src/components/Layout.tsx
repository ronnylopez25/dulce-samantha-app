import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bot,
  Cake,
  Calculator,
  Compass,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  Music,
  Receipt,
  RefreshCw,
  Type,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NavTab } from '../types';
import { NEGOCIO_NOMBRE, NEGOCIO_TELEFONO_LOCAL } from '../utils/format';
import { BrandLogo } from './BrandLogo';
import { RatesWidget } from './RatesWidget';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Panel Principal', shortLabel: 'Inicio', icon: Home },
  { id: 'encargos', label: 'Encargos y Agenda', shortLabel: 'Encargos', icon: Cake },
  { id: 'recetas', label: 'Costos y Recetas', shortLabel: 'Recetas', icon: Calculator },
  { id: 'gastos', label: 'Gastos y Compras', shortLabel: 'Gastos', icon: Receipt },
  { id: 'clientes', label: 'Clientes y Cobros', shortLabel: 'Clientes', icon: Users },
  { id: 'reportes', label: 'Reportes y Cierre', shortLabel: 'Reportes', icon: BarChart3 },
  { id: 'ayuda', label: 'Ayuda y Videos', shortLabel: 'Ayuda', icon: HelpCircle },
];

export const Layout: React.FC<LayoutProps> = ({ activeTab, onSelectTab, children }) => {
  const {
    user,
    demoMode,
    signOut,
    textoGrande,
    toggleTextoGrande,
    vozActiva,
    toggleVozActiva,
    musicaActiva,
    musicaSonando,
    toggleMusicaActiva,
    startRobotTour,
    setShowTour,
    reloadAllData,
    loadingData,
    toast,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const mobileBottomItems = NAV_ITEMS.slice(0, 4); // Inicio, Encargos, Recetas, Gastos + "Más"

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar Desktop */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 xl:w-72 bg-white border-r border-pink-100 sticky top-0 h-screen shrink-0 no-print">
        <div className="p-5 border-b border-pink-100 flex items-center gap-3">
          <BrandLogo size="md" />
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-[#374151] leading-tight truncate">
              {NEGOCIO_NOMBRE}
            </h2>
            <p className="text-xs font-semibold text-[#C2185B]">{NEGOCIO_TELEFONO_LOCAL}</p>
          </div>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-tour={`nav-${item.id}`}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#D81B60] to-[#C2185B] text-white shadow-md shadow-pink-200'
                    : 'text-[#374151] hover:bg-[#FFF0F5] hover:text-[#C2185B]'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-pink-100 space-y-2 bg-[#FFF8FA]/60">
          <button
            type="button"
            onClick={() => setShowTour(true)}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold bg-white border border-pink-200 text-[#C2185B] hover:bg-pink-50 transition cursor-pointer"
          >
            <Compass className="w-4 h-4" /> Tour de Bienvenida
          </button>

          <div className="flex items-center justify-between gap-2 px-2 pt-1">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#374151] truncate">
                {demoMode ? 'Modo Demo Local' : user?.email || 'Elvia'}
              </p>
              <p className="text-[11px] text-[#6B7280]">
                {demoMode ? 'Sin conexión a nube' : 'Sesión en la nube'}
              </p>
            </div>
            <button
              type="button"
              onClick={signOut}
              className="p-2 rounded-xl text-[#6B7280] hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Contenido Principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Banner Demo Mode si aplica */}
        {demoMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2 no-print">
            <span>
              <strong>Modo Vista Previa Local:</strong> Estás probando con datos guardados solo en este
              navegador. Configura <code className="bg-white px-1 rounded">.env</code> para conectar tu nube Supabase.
            </span>
            <button
              type="button"
              onClick={signOut}
              className="font-bold underline text-amber-950 cursor-pointer"
            >
              Volver a instrucciones
            </button>
          </div>
        )}

        {/* Topbar sticky */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-pink-100 px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 no-print">
          {/* Logo en móvil */}
          <div className="flex items-center gap-2 lg:hidden">
            <BrandLogo size="sm" />
            <div>
              <p className="font-display font-bold text-base text-[#374151] leading-none">
                {NEGOCIO_NOMBRE}
              </p>
              <p className="text-[10px] font-semibold text-[#C2185B]">{NEGOCIO_TELEFONO_LOCAL}</p>
            </div>
          </div>

          {/* Widget de Tasas (Dólar BCV, Euro BCV, Referencia) */}
          <RatesWidget />

          {/* Controles derechos: Guía con Robot, Música, Voz, Texto Grande + Recargar */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-tour="btn-robot-guide"
              onClick={startRobotTour}
              className="btn-cherry inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-2xl text-xs font-extrabold cursor-pointer shadow-md"
              title="Guía Automática con Robot: siéntate tranquila y mira cómo funciona toda la app paso a paso"
            >
              <Bot className="w-4 h-4" />
              <span>Guía con Robot</span>
            </button>

            <button
              type="button"
              data-music-toggle="true"
              onClick={toggleMusicaActiva}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                musicaActiva && musicaSonando
                  ? 'bg-[#FCE4EC] text-[#C2185B] border-[#F48FB1] shadow-xs'
                  : musicaActiva
                  ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                  : 'bg-white text-[#6B7280] border-pink-200 hover:bg-pink-50'
              }`}
              title={
                musicaActiva && musicaSonando
                  ? 'Apagar música de fondo'
                  : 'Encender música de fondo'
              }
            >
              <Music
                className={`w-4 h-4 ${
                  musicaActiva && musicaSonando ? 'animate-pulse text-[#D81B60]' : ''
                }`}
              />
              <span className="hidden md:inline">
                {musicaActiva && musicaSonando
                  ? 'Música ON'
                  : musicaActiva
                  ? 'Activar música'
                  : 'Música OFF'}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleVozActiva}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                vozActiva
                  ? 'bg-white text-[#C2185B] border-pink-200 hover:bg-pink-50'
                  : 'bg-gray-50 text-[#6B7280] border-gray-200 hover:bg-gray-100'
              }`}
              title={vozActiva ? 'Silenciar voz de bienvenida' : 'Activar voz de bienvenida'}
            >
              {vozActiva ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden xl:inline">{vozActiva ? 'Voz' : 'Sin voz'}</span>
            </button>

            <button
              type="button"
              data-tour="btn-texto-grande"
              onClick={toggleTextoGrande}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                textoGrande
                  ? 'bg-[#D81B60] text-white border-[#D81B60] shadow-xs'
                  : 'bg-white text-[#374151] border-pink-200 hover:bg-pink-50'
              }`}
              title="Agrandar fuentes y botones para leer con mayor comodidad"
            >
              <Type className="w-4 h-4" />
              <span className="hidden sm:inline">Texto Grande</span>
            </button>

            {!demoMode && (
              <button
                type="button"
                onClick={reloadAllData}
                disabled={loadingData}
                className="p-2 rounded-2xl bg-white border border-pink-200 text-[#6B7280] hover:text-[#D81B60] hover:bg-pink-50 transition cursor-pointer"
                title="Sincronizar datos de la nube"
              >
                <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
              </button>
            )}
          </div>
        </header>

        {/* Área de página con animación suave */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Bottom Navigation en Celular */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-pink-200 px-2 py-1.5 grid grid-cols-5 gap-1 shadow-lg no-print">
        {mobileBottomItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSelectTab(item.id);
              }}
              className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition cursor-pointer ${
                active ? 'text-[#D81B60] bg-[#FFF0F5]' : 'text-[#6B7280]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-bold mt-0.5">{item.shortLabel}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition cursor-pointer ${
            mobileMenuOpen || ['clientes', 'reportes', 'ayuda'].includes(activeTab)
              ? 'text-[#D81B60] bg-[#FFF0F5]'
              : 'text-[#6B7280]'
          }`}
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          <span className="text-[10px] font-bold mt-0.5">Más</span>
        </button>
      </nav>

      {/* Menú desplegable móvil ("Más") */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-30 no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-[#374151]/40 backdrop-blur-xs"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 320 }}
              className="fixed bottom-16 inset-x-3 bg-white rounded-3xl border border-[#F8BBD0] shadow-2xl p-4 space-y-2"
            >
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#C2185B] px-2">
                Más secciones
              </p>
              {NAV_ITEMS.slice(4).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold cursor-pointer ${
                      active ? 'bg-[#D81B60] text-white' : 'bg-[#FFF8FA] text-[#374151]'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </button>
                );
              })}

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-pink-100">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowTour(true);
                  }}
                  className="btn-pastel py-2.5 px-3 rounded-2xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Compass className="w-4 h-4" /> Ver Tour
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    signOut();
                  }}
                  className="py-2.5 px-3 rounded-2xl text-xs font-bold bg-rose-50 text-rose-700 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" /> Salir
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Toast flotante */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            className={`fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-50 px-4 py-3 rounded-2xl shadow-xl border text-sm font-bold max-w-sm no-print ${
              toast.type === 'error'
                ? 'bg-rose-600 text-white border-rose-500'
                : toast.type === 'info'
                ? 'bg-[#374151] text-white border-gray-600'
                : 'bg-emerald-600 text-white border-emerald-500'
            }`}
          >
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
