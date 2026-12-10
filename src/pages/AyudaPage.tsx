import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  ChevronDown,
  ChevronUp,
  Compass,
  Database,
  Edit3,
  ExternalLink,
  FileText,
  Music,
  Play,
  Plus,
  RotateCcw,
  Smartphone,
  Sparkles,
  Trash2,
  Video,
  Volume2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Videotutorial } from '../types';
import { Modal } from '../components/Modal';
import { downloadManualPDF } from '../utils/manualPdf';

const FAQS = [
  {
    q: '¿Qué pasa con mis pedidos anteriores si hoy sube el dólar?',
    a: '¡Nada se altera! Cada encargo, abono y gasto guarda la tasa exacta con la que se registró ese día. Tus cierres y ganancias pasadas siempre quedarán intactos.',
  },
  {
    q: '¿Cómo instalo Dulce Samantha en mi celular sin descargar ningún APK?',
    a: 'Abre la página en Chrome (Android) o Safari (iPhone). En Android toca los 3 puntitos arriba a la derecha → "Instalar aplicación" o "Agregar a pantalla principal". En iPhone toca el botón Compartir (cuadrito con flecha hacia arriba) → "Agregar a inicio". ¡Listo, aparecerá con el logo de Dulce Samantha!',
  },
  {
    q: '¿Tengo que llevar inventario por gramos todos los días?',
    a: 'No. El módulo de Recetas y Costos funciona sin inventario físico estricto: solo actualizas el precio de un ingrediente cuando suba en el mercado y todas las recetas se recalculan solas.',
  },
  {
    q: '¿Cómo mando una tarjetica bonita de comprobante al cliente?',
    a: 'En la pantalla de Encargos, toca el botón "Comprobante PNG" del pedido. Podrás descargar o compartir una tarjeta con tu logo, fecha de entrega, tortas, abonado y saldo pendiente.',
  },
  {
    q: '¿Cómo sé qué ingredientes comprar para las tortas de la semana?',
    a: 'Entra a Encargos y toca la pestaña "Lista de Compras". Elige el rango de fechas (por ejemplo, Próximos 7 días) y el sistema suma automáticamente todos los ingredientes de tus pedidos activos.',
  },
];

function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) {
      const id = u.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
      if (u.pathname.includes('/shorts/')) {
        const id = u.pathname.split('/shorts/')[1]?.split('/')[0];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export const AyudaPage: React.FC = () => {
  const {
    videotutoriales,
    saveVideotutorial,
    deleteVideotutorial,
    setShowTour,
    startRobotTour,
    demoMode,
    clearDemoData,
    seedBaseIngredientes,
    triggerStarRain,
    vozActiva,
    toggleVozActiva,
    speakWelcome,
    musicaActiva,
    musicaSonando,
    toggleMusicaActiva,
    showToast,
  } = useApp();

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Videotutorial | null>(null);
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [url, setUrl] = useState('');
  const [categoria, setCategoria] = useState('General');
  const [saving, setSaving] = useState(false);

  const openVideoModal = (vid?: Videotutorial) => {
    if (vid) {
      setEditing(vid);
      setTitulo(vid.titulo);
      setDescripcion(vid.descripcion || '');
      setUrl(vid.url || '');
      setCategoria(vid.categoria || 'General');
    } else {
      setEditing(null);
      setTitulo('');
      setDescripcion('');
      setUrl('');
      setCategoria('Encargos');
    }
    setModalOpen(true);
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) {
      showToast('Escribe un título para el video.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveVideotutorial({
        id: editing?.id,
        titulo: titulo.trim(),
        descripcion: descripcion.trim(),
        url: url.trim(),
        categoria: categoria.trim() || 'General',
        orden: editing?.orden ?? videotutoriales.length + 1,
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div data-tour="ayuda-header" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
            Ayuda y Videotutoriales 💡
          </h1>
          <p className="text-sm text-[#6B7280]">
            Guía paso a paso, preguntas frecuentes y espacio para videos cortos grabados por la familia.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={startRobotTour}
            className="btn-cherry px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Bot className="w-4 h-4" /> Guía con Robot
          </button>

          <button
            type="button"
            onClick={() => {
              downloadManualPDF();
              showToast('Manual de Instrucciones (.pdf) descargado 📄');
            }}
            className="btn-pastel px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4" /> Manual en PDF
          </button>

          <button
            type="button"
            onClick={() => setShowTour(true)}
            className="btn-pastel px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4" /> Repetir Bienvenida
          </button>
        </div>
      </div>

      {/* Tarjeta de instalación en celular + Voz y Música */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-3d rounded-3xl p-5 bg-gradient-to-r from-[#FFF0F5] via-white to-[#FFF8FA] flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FCE4EC] text-[#D81B60] flex items-center justify-center shrink-0">
            <Smartphone className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-[#374151]">
              Úsalo como App en tu celular (sin APK)
            </h2>
            <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">
              <strong>Android (Chrome):</strong> menú ⋮ → <em>"Instalar aplicación"</em>.{' '}
              <strong>iPhone (Safari):</strong> botón Compartir → <em>"Agregar a pantalla de inicio"</em>.
              Tendrás el ícono de <strong>Dulce Samantha</strong> directo en tu teléfono.
            </p>
          </div>
        </div>

        <div className="card-3d rounded-3xl p-5 bg-white flex flex-col justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-pink-100 text-[#D81B60] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-base text-[#374151]">
                Ambiente: Voz de Bienvenida y Música
              </h2>
              <p className="text-xs text-[#6B7280]">
                Activa o silencia el saludo de voz y la música suave de fondo.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-music-toggle="true"
              onClick={toggleMusicaActiva}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border ${
                musicaActiva && musicaSonando
                  ? 'bg-[#D81B60] text-white border-[#D81B60]'
                  : musicaActiva
                  ? 'bg-amber-50 text-amber-800 border-amber-300'
                  : 'bg-[#FFF8FA] text-[#374151] border-pink-200'
              }`}
            >
              <Music className="w-4 h-4" />
              {musicaActiva && musicaSonando
                ? 'Música: Sonando'
                : musicaActiva
                ? 'Tocar para encender música'
                : 'Música: Apagada'}
            </button>

            <button
              type="button"
              onClick={toggleVozActiva}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer border ${
                vozActiva
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-[#FFF8FA] text-[#374151] border-pink-200'
              }`}
            >
              <Volume2 className="w-4 h-4" />
              {vozActiva ? 'Voz: Activada' : 'Voz: Silenciada'}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerStarRain();
                speakWelcome(true);
              }}
              className="btn-pastel px-3.5 py-2 rounded-2xl text-xs font-bold cursor-pointer"
            >
              Probar saludo y estrellas ✨
            </button>
          </div>
        </div>
      </div>

      {/* Herramientas de Modo Local / Limpiar Datos de Prueba */}
      {demoMode && (
        <div className="card-soft rounded-3xl p-5 border-amber-200 bg-amber-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-sm text-[#374151]">
                Gestión de Datos en Modo Local
              </h2>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Limpia todos los datos locales para empezar desde cero o carga ejemplos si deseas ver cómo lucen los gráficos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    '¿Seguro que quieres borrar todos los pedidos, clientes, recetas y gastos guardados en este navegador para empezar desde cero?'
                  )
                ) {
                  clearDemoData();
                }
              }}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <RotateCcw className="w-4 h-4" /> Limpiar datos / Resetear demo
            </button>

            <button
              type="button"
              onClick={seedBaseIngredientes}
              className="btn-pastel px-4 py-2.5 rounded-2xl text-xs font-bold cursor-pointer"
            >
              Cargar ingredientes base
            </button>
          </div>
        </div>
      )}

      {/* Sección Videotutoriales (YouTube / Google Drive) */}
      <div className="card-soft rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-pink-100 text-[#D81B60] flex items-center justify-center">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-lg text-[#374151]">
                Videotutoriales Cortos
              </h2>
              <p className="text-xs text-[#6B7280]">
                Pega aquí enlaces de YouTube o Google Drive con videos rápidos hechos para Elvia.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openVideoModal()}
            className="btn-pastel px-3.5 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Agregar video
          </button>
        </div>

        {videotutoriales.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[#FFF8FA] border border-dashed border-[#F48FB1] text-center">
            <p className="text-sm font-bold text-[#374151]">
              Espacio listo para tus videos de YouTube o Google Drive
            </p>
            <p className="text-xs text-[#6B7280] mt-1">
              Pulsa "+ Agregar video" para pegar el enlace de un tutorial corto.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {videotutoriales.map((vid) => {
              const embedUrl = getYouTubeEmbedUrl(vid.url);
              return (
                <div
                  key={vid.id}
                  className="p-4 rounded-2xl bg-[#FFF8FA] border border-pink-100 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-pink-100 text-[#AD1457] text-[10px] font-extrabold mb-1">
                          {vid.categoria || 'Tutorial'}
                        </span>
                        <h3 className="font-bold text-sm text-[#374151]">{vid.titulo}</h3>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openVideoModal(vid)}
                          className="p-1.5 rounded-lg text-[#6B7280] hover:bg-pink-100 hover:text-[#D81B60] cursor-pointer"
                          title="Editar enlace"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('¿Eliminar este videotutorial?')) {
                              deleteVideotutorial(vid.id);
                            }
                          }}
                          className="p-1.5 rounded-lg text-[#6B7280] hover:bg-rose-100 hover:text-rose-600 cursor-pointer"
                          title="Eliminar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {vid.descripcion && (
                      <p className="text-xs text-[#6B7280] leading-relaxed">{vid.descripcion}</p>
                    )}

                    {embedUrl ? (
                      <div className="aspect-video rounded-xl overflow-hidden border border-pink-200 bg-black">
                        <iframe
                          src={embedUrl}
                          title={vid.titulo}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : vid.url ? (
                      <a
                        href={vid.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#F48FB1] text-[#C2185B] text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-pink-50 transition"
                      >
                        <Play className="w-4 h-4 fill-current" /> Ver video tutorial{' '}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openVideoModal(vid)}
                        className="w-full py-2.5 px-4 rounded-xl bg-white border border-dashed border-[#F48FB1] text-[#6B7280] text-xs font-semibold hover:text-[#C2185B] hover:bg-pink-50 cursor-pointer"
                      >
                        + Pegar enlace de YouTube o Google Drive aquí
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preguntas Frecuentes */}
      <div className="card-soft rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-10 h-10 rounded-2xl bg-pink-100 text-[#D81B60] flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <h2 className="font-extrabold text-lg text-[#374151]">Preguntas Frecuentes</h2>
        </div>

        <div className="space-y-2">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-pink-100 bg-[#FFF8FA] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                >
                  <span className="font-bold text-sm text-[#374151]">{item.q}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-[#D81B60] shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[#6B7280] shrink-0" />
                  )}
                </button>
                {isOpen && (
                  <div className="px-4 pb-4 text-xs text-[#6B7280] leading-relaxed border-t border-pink-100 pt-3 bg-white">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Agregar/Editar Video */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Videotutorial' : 'Agregar Videotutorial 🎬'}
        subtitle="Pega el enlace de YouTube o Google Drive"
        maxWidth="md"
      >
        <form onSubmit={handleSaveVideo} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Título *</label>
            <input
              type="text"
              required
              placeholder="Ej: Cómo registrar un abono en Pago Móvil"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Categoría</label>
            <input
              type="text"
              placeholder="Ej: Encargos, Recetas, Reportes"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Enlace de YouTube o Google Drive
            </label>
            <input
              type="url"
              placeholder="https://www.youtube.com/watch?v=... o https://drive.google.com/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Descripción breve
            </label>
            <textarea
              rows={2}
              placeholder="¿Qué explica este video?"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#6B7280] hover:bg-gray-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-cherry px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar video'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
