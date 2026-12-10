import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Edit3,
  History,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Cliente, Encargo } from '../types';
import { calcularResumenEncargo } from '../utils/calculations';
import {
  formatBs,
  formatFechaCorta,
  formatUSD,
  getTasaActivaValor,
  round2,
} from '../utils/format';
import { generarEnlaceWhatsApp, mensajeRecordatorioCobro } from '../utils/whatsapp';
import { HelpButton } from '../components/HelpButton';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';

export const ClientesPage: React.FC = () => {
  const { clientes, encargos, tasas, saveCliente, deleteCliente, showToast } = useApp();
  const tasaActual = getTasaActivaValor(tasas);

  const [tab, setTab] = useState<'todos' | 'por_cobrar'>('todos');
  const [search, setSearch] = useState('');

  // Modal crear/editar cliente
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Cliente | null>(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  // Modal historial de encargos
  const [historyClient, setHistoryClient] = useState<Cliente | null>(null);

  const openModal = (c?: Cliente) => {
    if (c) {
      setEditing(c);
      setNombre(c.nombre);
      setTelefono(c.telefono || '');
      setDireccion(c.direccion || '');
      setNotas(c.notas || '');
    } else {
      setEditing(null);
      setNombre('');
      setTelefono('');
      setDireccion('');
      setNotas('');
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) {
      showToast('Escribe el nombre del cliente.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveCliente({
        id: editing?.id,
        nombre: nombre.trim(),
        telefono: telefono.trim(),
        direccion: direccion.trim(),
        notas: notas.trim(),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  // Enriquecer cada cliente con estadísticas de encargos y saldo pendiente
  const clientesConStats = useMemo(() => {
    return clientes.map((cli) => {
      const pedidos = encargos
        .filter((e) => e.cliente_id === cli.id)
        .sort((a, b) => b.fecha_entrega.localeCompare(a.fecha_entrega));

      const pendientesPago: Encargo[] = [];
      let saldoPendienteUsd = 0;
      let totalCompradoUsd = 0;

      pedidos.forEach((p) => {
        if (p.estado === 'cancelado') return;
        const r = calcularResumenEncargo(p);
        totalCompradoUsd += r.totalUsd;
        if (r.saldoPendienteUsd > 0.01) {
          saldoPendienteUsd += r.saldoPendienteUsd;
          pendientesPago.push(p);
        }
      });

      return {
        cliente: cli,
        pedidos,
        pendientesPago,
        saldoPendienteUsd: round2(saldoPendienteUsd),
        totalCompradoUsd: round2(totalCompradoUsd),
      };
    });
  }, [clientes, encargos]);

  const totalPorCobrar = useMemo(
    () => round2(clientesConStats.reduce((acc, c) => acc + c.saldoPendienteUsd, 0)),
    [clientesConStats]
  );

  const countPorCobrar = useMemo(
    () => clientesConStats.filter((c) => c.saldoPendienteUsd > 0.01).length,
    [clientesConStats]
  );

  const filtrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clientesConStats
      .filter((item) => {
        if (tab === 'por_cobrar' && item.saldoPendienteUsd <= 0.01) return false;
        if (!q) return true;
        return (
          item.cliente.nombre.toLowerCase().includes(q) ||
          (item.cliente.telefono || '').includes(q) ||
          (item.cliente.direccion || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        tab === 'por_cobrar'
          ? b.saldoPendienteUsd - a.saldoPendienteUsd
          : a.cliente.nombre.localeCompare(b.cliente.nombre, 'es')
      );
  }, [clientesConStats, tab, search]);

  const historyStats = historyClient
    ? clientesConStats.find((c) => c.cliente.id === historyClient.id)
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
            Clientes y Cuentas por Cobrar 💗
          </h1>
          <p className="text-sm text-[#6B7280]">
            Tu agenda de clientes frecuentes, historial de tortas y recordatorios de cobro en 1 clic.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HelpButton
            pantalla="Clientes y Cuentas por Cobrar"
            pasos={[
              {
                emoji: '📒',
                titulo: 'Agenda de clientes siempre a mano',
                detalle:
                  'Guarda nombre, teléfono y dirección o referencia de entrega de cada cliente. Toca el botón de WhatsApp para escribirle al instante.',
              },
              {
                emoji: '💰',
                titulo: 'Pestaña "Por Cobrar"',
                detalle:
                  'Filtra en 1 toque exactamente quién tiene saldos pendientes y cuánto suman en $ y Bs.',
              },
              {
                emoji: '💬',
                titulo: 'Recordatorio elegante por WhatsApp',
                detalle:
                  'Pulsa "Recordar cobro" para abrir WhatsApp con un mensaje respetuoso y firmado por Dulce Samantha con el saldo exacto.',
              },
            ]}
          />

          <button
            type="button"
            onClick={() => openModal()}
            className="btn-cherry px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nuevo Cliente
          </button>
        </div>
      </div>

      {/* Banner resumen cuentas por cobrar */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-amber-50/70 via-white to-[#FFF0F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
              Total Cuentas por Cobrar ({countPorCobrar} cliente{countPorCobrar === 1 ? '' : 's'})
            </p>
            <p className="text-2xl font-extrabold text-[#374151]">
              {formatUSD(totalPorCobrar)}{' '}
              <span className="text-sm font-semibold text-[#6B7280]">
                ({formatBs(totalPorCobrar * tasaActual)})
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setTab(tab === 'por_cobrar' ? 'todos' : 'por_cobrar')}
          className="btn-pastel px-4 py-2.5 rounded-2xl text-xs font-bold cursor-pointer"
        >
          {tab === 'por_cobrar' ? 'Ver todos los clientes' : 'Filtrar solo Por Cobrar'}
        </button>
      </div>

      {/* Subtabs + búsqueda */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-white border border-[#F8BBD0] shadow-xs">
          <button
            type="button"
            onClick={() => setTab('todos')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'todos' ? 'bg-[#D81B60] text-white' : 'text-[#6B7280]'
            }`}
          >
            <Users className="w-4 h-4" /> Todos ({clientes.length})
          </button>
          <button
            type="button"
            data-tour="clientes-tab-por-cobrar"
            onClick={() => setTab('por_cobrar')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'por_cobrar' ? 'bg-amber-600 text-white' : 'text-[#6B7280]'
            }`}
          >
            <AlertCircle className="w-4 h-4" /> Por Cobrar ({countPorCobrar})
          </button>
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-[#F48FB1] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por nombre, teléfono o dirección..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-pink-200 text-sm"
          />
        </div>
      </div>

      {/* Lista de clientes */}
      {filtrados.length === 0 ? (
        <EmptyState
          type="client"
          title={
            tab === 'por_cobrar'
              ? '¡Excelente! No tienes saldos pendientes por cobrar'
              : 'No hay clientes en tu directorio'
          }
          description={
            tab === 'por_cobrar'
              ? 'Todos tus clientes están al día con sus pagos.'
              : 'Agrega tus clientes aquí o créalos directamente al registrar un encargo nuevo.'
          }
          actionLabel={tab === 'todos' ? '+ Agregar cliente' : undefined}
          onAction={tab === 'todos' ? () => openModal() : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtrados.map(({ cliente, pedidos, pendientesPago, saldoPendienteUsd, totalCompradoUsd }) => {
            const waChat = generarEnlaceWhatsApp(
              cliente.telefono,
              `¡Hola ${cliente.nombre}! Te saludamos desde Dulce Samantha 🎂💗`
            );
            const waCobro = generarEnlaceWhatsApp(
              cliente.telefono,
              mensajeRecordatorioCobro(cliente, pendientesPago, tasaActual)
            );

            return (
              <motion.div
                key={cliente.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="card-3d rounded-3xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-base text-[#374151]">{cliente.nombre}</h3>
                    {cliente.telefono && (
                      <p className="text-xs text-[#6B7280] inline-flex items-center gap-1 mt-0.5">
                        <Phone className="w-3.5 h-3.5 text-[#D81B60]" /> {cliente.telefono}
                      </p>
                    )}
                    {cliente.direccion && (
                      <p className="text-xs text-[#6B7280] flex items-start gap-1 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-[#F48FB1] shrink-0 mt-0.5" />
                        <span>{cliente.direccion}</span>
                      </p>
                    )}
                  </div>

                  {saldoPendienteUsd > 0.01 ? (
                    <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-extrabold shrink-0">
                      Debe {formatUSD(saldoPendienteUsd)}
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold shrink-0">
                      Al día ✓
                    </span>
                  )}
                </div>

                {cliente.notas && (
                  <p className="text-xs text-[#6B7280] bg-[#FFF8FA] p-2.5 rounded-xl border border-pink-100">
                    📝 {cliente.notas}
                  </p>
                )}

                <div className="flex items-center justify-between text-xs text-[#6B7280] pt-1">
                  <span>
                    <strong>{pedidos.length}</strong> encargo(s) · Total histórico:{' '}
                    <strong className="text-[#374151]">{formatUSD(totalCompradoUsd)}</strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-pink-100">
                  <div className="flex flex-wrap gap-1.5">
                    {saldoPendienteUsd > 0.01 ? (
                      <a
                        href={waCobro}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> Recordar cobro
                      </a>
                    ) : (
                      <a
                        href={waChat}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => setHistoryClient(cliente)}
                      className="btn-pastel px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" /> Historial
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openModal(cliente)}
                      className="p-2 rounded-xl text-[#6B7280] hover:bg-pink-50 hover:text-[#D81B60] cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`¿Eliminar a "${cliente.nombre}"?`)) {
                          deleteCliente(cliente.id);
                        }
                      }}
                      className="p-2 rounded-xl text-[#6B7280] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal Cliente */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Cliente' : 'Nuevo Cliente 💗'}
        maxWidth="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Nombre completo *</label>
            <input
              type="text"
              required
              placeholder="Ej: María Fernanda Rojas"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Teléfono / WhatsApp
            </label>
            <input
              type="tel"
              placeholder="Ej: 04124834298"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Dirección / Referencia de entrega
            </label>
            <input
              type="text"
              placeholder="Ej: Urb. Los Naranjos, casa blanca al lado de..."
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Preferencias / Notas
            </label>
            <textarea
              rows={2}
              placeholder="Ej: Le gusta sin mucho dulce, siempre encarga torta con quesito"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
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
              {saving ? 'Guardando...' : 'Guardar Cliente'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Historial */}
      <Modal
        open={Boolean(historyClient)}
        onClose={() => setHistoryClient(null)}
        title={`Historial de ${historyClient?.nombre || ''}`}
        subtitle={`${historyStats?.pedidos.length || 0} encargo(s) registrado(s)`}
        maxWidth="lg"
      >
        {historyStats && historyStats.pedidos.length > 0 ? (
          <div className="space-y-2.5">
            {historyStats.pedidos.map((p) => {
              const r = calcularResumenEncargo(p);
              return (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-[#FFF8FA] border border-pink-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-sm text-[#374151]">
                      Encargo #{p.numero_encargo} · {formatFechaCorta(p.fecha_entrega)}
                    </p>
                    <p className="text-xs text-[#6B7280]">
                      {p.items.map((i) => `${i.cantidad}x ${i.nombre_producto}`).join(', ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-sm text-[#374151]">
                      {formatUSD(r.totalUsd)}
                    </p>
                    {r.estaPagado ? (
                      <span className="text-[11px] font-bold text-emerald-700">Pagado ✓</span>
                    ) : (
                      <span className="text-[11px] font-bold text-rose-700">
                        Pendiente: {formatUSD(r.saldoPendienteUsd)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[#6B7280] text-center py-6">
            Este cliente aún no tiene encargos registrados.
          </p>
        )}
      </Modal>
    </div>
  );
};
