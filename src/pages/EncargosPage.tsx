import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  CreditCard,
  Edit3,
  Image as ImageIcon,
  List,
  MessageCircle,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Encargo, EstadoEncargo, ESTADOS_ENCARGO } from '../types';
import { calcularResumenEncargo } from '../utils/calculations';
import {
  formatFechaCorta,
  formatFechaLarga,
  formatHora12h,
  formatUSD,
  getTasaActivaValor,
} from '../utils/format';
import { generarEnlaceWhatsApp, mensajeResumenEncargo } from '../utils/whatsapp';
import { HelpButton } from '../components/HelpButton';
import { EmptyState } from '../components/EmptyState';
import { OrderFormModal } from '../components/OrderFormModal';
import { OrderPaymentsModal } from '../components/OrderPaymentsModal';
import { ReceiptImageModal } from '../components/ReceiptImageModal';
import { ShoppingListView } from '../components/ShoppingListView';
import { Modal } from '../components/Modal';

interface EncargosPageProps {
  openNewTrigger?: number;
  highlightOrderId?: string | null;
  onClearHighlight?: () => void;
}

export const EncargosPage: React.FC<EncargosPageProps> = ({
  openNewTrigger = 0,
  highlightOrderId,
  onClearHighlight,
}) => {
  const { encargos, clientes, tasas, updateEstadoEncargo, deleteEncargo } = useApp();

  const [vista, setVista] = useState<'lista' | 'agenda' | 'compras'>('lista');
  const [filtroEstado, setFiltroEstado] = useState<EstadoEncargo | 'todos'>('todos');
  const [busqueda, setBusqueda] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Encargo | null>(null);
  const [paymentsOrderId, setPaymentsOrderId] = useState<string | null>(null);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);
  const [zoomFotoUrl, setZoomFotoUrl] = useState<string | null>(null);

  const tasaActual = getTasaActivaValor(tasas);
  const clientesMap = useMemo(() => new Map(clientes.map((c) => [c.id, c])), [clientes]);

  useEffect(() => {
    if (openNewTrigger > 0) {
      setEditingOrder(null);
      setFormOpen(true);
    }
  }, [openNewTrigger]);

  useEffect(() => {
    if (highlightOrderId) {
      setVista('lista');
      setFiltroEstado('todos');
      setPaymentsOrderId(highlightOrderId);
      onClearHighlight?.();
    }
  }, [highlightOrderId, onClearHighlight]);

  const encargosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return encargos
      .filter((e) => {
        if (filtroEstado !== 'todos' && e.estado !== filtroEstado) return false;
        if (!q) return true;
        const cli = clientesMap.get(e.cliente_id);
        const productos = e.items.map((i) => i.nombre_producto).join(' ').toLowerCase();
        return (
          (cli?.nombre || '').toLowerCase().includes(q) ||
          (cli?.telefono || '').includes(q) ||
          productos.includes(q) ||
          (e.detalles || '').toLowerCase().includes(q) ||
          String(e.numero_encargo).includes(q)
        );
      })
      .sort((a, b) =>
        `${a.fecha_entrega} ${a.hora_entrega}`.localeCompare(
          `${b.fecha_entrega} ${b.hora_entrega}`
        )
      );
  }, [encargos, filtroEstado, busqueda, clientesMap]);

  // Agrupación para vista Agenda
  const agendaPorFecha = useMemo(() => {
    const map = new Map<string, Encargo[]>();
    encargosFiltrados.forEach((e) => {
      const list = map.get(e.fecha_entrega) || [];
      list.push(e);
      map.set(e.fecha_entrega, list);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [encargosFiltrados]);

  const paymentsOrder = useMemo(
    () => encargos.find((e) => e.id === paymentsOrderId) || null,
    [encargos, paymentsOrderId]
  );

  const receiptOrder = useMemo(
    () => encargos.find((e) => e.id === receiptOrderId) || null,
    [encargos, receiptOrderId]
  );

  const renderOrderCard = (encargo: Encargo, idx = 0) => {
    const cliente = clientesMap.get(encargo.cliente_id);
    const resumen = calcularResumenEncargo(encargo);
    const estadoMeta =
      ESTADOS_ENCARGO.find((es) => es.value === encargo.estado) || ESTADOS_ENCARGO[0];
    const waUrl = generarEnlaceWhatsApp(
      cliente?.telefono || '',
      mensajeResumenEncargo(encargo, cliente, tasaActual)
    );

    return (
      <motion.div
        key={encargo.id}
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="card-3d rounded-3xl p-4 sm:p-5 space-y-3.5"
      >
        {/* Encabezado tarjeta */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            {encargo.foto_referencia_url ? (
              <button
                type="button"
                onClick={() => setZoomFotoUrl(encargo.foto_referencia_url)}
                className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#F8BBD0] shrink-0 cursor-zoom-in hover:opacity-90 transition"
                title="Ver foto de referencia grande"
              >
                <img
                  src={encargo.foto_referencia_url}
                  alt="Foto referencia"
                  className="w-full h-full object-cover"
                />
              </button>
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#FFF0F5] to-[#F8BBD0] text-[#C2185B] font-extrabold text-sm flex items-center justify-center shrink-0">
                #{encargo.numero_encargo}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-[#C2185B]">
                  #{encargo.numero_encargo}
                </span>
                <h3 className="font-extrabold text-base text-[#374151] truncate">
                  {cliente?.nombre || 'Cliente'}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6B7280] mt-1">
                <span className="inline-flex items-center gap-1 font-semibold text-[#374151]">
                  <Calendar className="w-3.5 h-3.5 text-[#D81B60]" />
                  {formatFechaCorta(encargo.fecha_entrega)}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#C2185B]">
                  <Clock className="w-3.5 h-3.5" />
                  {formatHora12h(encargo.hora_entrega)}
                </span>
                {cliente?.telefono && <span>📞 {cliente.telefono}</span>}
              </div>
            </div>
          </div>

          {/* Selector rápido de estado */}
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={encargo.estado}
              onChange={(e) =>
                updateEstadoEncargo(encargo.id, e.target.value as EstadoEncargo)
              }
              className={`px-3 py-1.5 rounded-full text-xs font-extrabold border cursor-pointer focus:outline-none ${estadoMeta.bg} ${estadoMeta.color} ${estadoMeta.border}`}
            >
              {ESTADOS_ENCARGO.map((es) => (
                <option key={es.value} value={es.value}>
                  {es.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Lista de productos y notas */}
        <div className="p-3 rounded-2xl bg-[#FFF8FA] border border-pink-100 space-y-1.5">
          {encargo.items.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#374151]">
                🍰 {item.cantidad}x {item.nombre_producto}
                {item.escala && item.escala !== 1 ? ` (${item.escala}x)` : ''}
              </span>
              <span className="font-bold text-[#374151] shrink-0">
                {formatUSD(item.precio_unitario_usd * item.cantidad)}
              </span>
            </div>
          ))}
          {encargo.detalles && (
            <p className="text-xs text-[#6B7280] pt-1.5 border-t border-pink-100 leading-relaxed">
              <strong className="text-[#C2185B]">Notas:</strong> {encargo.detalles}
            </p>
          )}
        </div>

        {/* Barra de pago */}
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span>
                Total: <strong className="text-[#374151]">{formatUSD(resumen.totalUsd)}</strong>
              </span>
              <span className="text-emerald-700">
                Abonado: <strong>{formatUSD(resumen.totalPagadoUsd)}</strong>
              </span>
            </div>
            {resumen.estaPagado ? (
              <span className="font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                ✓ Pagado completo
              </span>
            ) : (
              <span className="font-extrabold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-200">
                Falta: {formatUSD(resumen.saldoPendienteUsd)}
              </span>
            )}
          </div>
          <div className="w-full h-2 rounded-full bg-pink-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                resumen.estaPagado ? 'bg-emerald-500' : 'bg-[#D81B60]'
              }`}
              style={{ width: `${resumen.porcentajePagado}%` }}
            />
          </div>
        </div>

        {/* Botones de acción */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-pink-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-tour={idx === 0 ? 'order-btn-abonos' : undefined}
              onClick={() => setPaymentsOrderId(encargo.id)}
              className="btn-pastel px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              Abonos ({encargo.pagos.length})
            </button>

            <a
              href={waUrl}
              data-tour={idx === 0 ? 'order-btn-whatsapp' : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center gap-1.5 transition"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>

            <button
              type="button"
              data-tour={idx === 0 ? 'order-btn-comprobante' : undefined}
              onClick={() => setReceiptOrderId(encargo.id)}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-white border border-pink-200 text-[#C2185B] hover:bg-pink-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Comprobante PNG
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setEditingOrder(encargo);
                setFormOpen(true);
              }}
              className="p-2 rounded-xl text-[#6B7280] hover:bg-pink-50 hover:text-[#D81B60] cursor-pointer"
              title="Editar encargo"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    `¿Seguro que quieres eliminar el encargo #${encargo.numero_encargo}?`
                  )
                ) {
                  deleteEncargo(encargo.id);
                }
              }}
              className="p-2 rounded-xl text-[#6B7280] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              title="Eliminar encargo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </motion.div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
            Encargos y Agenda 🎂
          </h1>
          <p className="text-sm text-[#6B7280]">
            Gestiona pedidos, abonos, fotos de referencia, comprobantes y tu lista de compras.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HelpButton
            pantalla="Encargos y Agenda"
            pasos={[
              {
                emoji: '➕',
                titulo: 'Anota tu encargo en segundos',
                detalle:
                  'Toca "+ Nuevo Encargo", elige el cliente (o créalo allí mismo), selecciona la torta y sube la foto de referencia si el cliente te mandó una.',
              },
              {
                emoji: '💳',
                titulo: 'Registra abonos parciales',
                detalle:
                  'Usa el botón "Abonos" para ir sumando pagos en $ o Bs. (Pago Móvil, Efectivo, etc.). El sistema calcula solo cuánto falta.',
              },
              {
                emoji: '🖼️',
                titulo: 'Envía comprobantes bonitos',
                detalle:
                  'Pulsa "WhatsApp" para enviar el texto listo o "Comprobante PNG" para descargar una tarjetica con el logo de Dulce Samantha.',
              },
              {
                emoji: '🛒',
                titulo: 'Usa la Lista de Compras automática',
                detalle:
                  'Cambia a la pestaña "Lista de Compras" para sumar automáticamente todos los ingredientes que necesitas para la semana.',
              },
            ]}
            consejo='Cuando un pedido ya esté pagado completo y lo marques como "Entregado", ¡el sistema lo celebrará contigo!'
          />

          <button
            type="button"
            data-tour="btn-nuevo-encargo"
            onClick={() => {
              setEditingOrder(null);
              setFormOpen(true);
            }}
            className="btn-cherry px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Nuevo Encargo
          </button>
        </div>
      </div>

      {/* Selector de vista: Lista / Agenda / Lista de Compras */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-white border border-[#F8BBD0] shadow-xs">
          <button
            type="button"
            onClick={() => setVista('lista')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              vista === 'lista' ? 'bg-[#D81B60] text-white shadow-xs' : 'text-[#6B7280] hover:text-[#374151]'
            }`}
          >
            <List className="w-4 h-4" /> Lista
          </button>
          <button
            type="button"
            data-tour="encargos-tab-agenda"
            onClick={() => setVista('agenda')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              vista === 'agenda' ? 'bg-[#D81B60] text-white shadow-xs' : 'text-[#6B7280] hover:text-[#374151]'
            }`}
          >
            <Calendar className="w-4 h-4" /> Agenda
          </button>
          <button
            type="button"
            data-tour="encargos-tab-compras"
            onClick={() => setVista('compras')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              vista === 'compras' ? 'bg-[#D81B60] text-white shadow-xs' : 'text-[#6B7280] hover:text-[#374151]'
            }`}
          >
            <ShoppingBasket className="w-4 h-4" /> Lista de Compras
          </button>
        </div>

        {vista !== 'compras' && (
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-[#F48FB1] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por cliente, torta o #pedido..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-pink-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#F48FB1]"
            />
          </div>
        )}
      </div>

      {vista === 'compras' ? (
        <ShoppingListView />
      ) : (
        <>
          {/* Filtros de estado */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setFiltroEstado('todos')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                filtroEstado === 'todos'
                  ? 'bg-[#374151] text-white'
                  : 'bg-white border border-pink-200 text-[#6B7280] hover:bg-pink-50'
              }`}
            >
              Todos ({encargos.length})
            </button>
            {ESTADOS_ENCARGO.map((es) => {
              const count = encargos.filter((e) => e.estado === es.value).length;
              return (
                <button
                  key={es.value}
                  type="button"
                  onClick={() => setFiltroEstado(es.value)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition cursor-pointer ${
                    filtroEstado === es.value
                      ? `${es.bg} ${es.color} ${es.border} ring-2 ring-pink-300`
                      : 'bg-white border-pink-100 text-[#6B7280] hover:bg-pink-50'
                  }`}
                >
                  {es.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Contenido Lista o Agenda */}
          {encargosFiltrados.length === 0 ? (
            <EmptyState
              type="cake"
              title="No hay encargos aquí todavía"
              description="Cuando registres un encargo nuevo aparecerá organizado por fecha con su estado, foto de referencia y abonos."
              actionLabel="+ Crear nuevo encargo"
              onAction={() => {
                setEditingOrder(null);
                setFormOpen(true);
              }}
            />
          ) : vista === 'lista' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {encargosFiltrados.map((e, i) => renderOrderCard(e, i))}
            </div>
          ) : (
            <div className="space-y-6">
              {agendaPorFecha.map(([fecha, lista]) => (
                <div key={fecha} className="space-y-3">
                  <div className="flex items-center gap-2.5 sticky top-16 z-10 py-1.5 bg-[#FFF8FA]/95 backdrop-blur-xs">
                    <span className="px-3.5 py-1.5 rounded-full bg-[#D81B60] text-white text-xs font-extrabold capitalize shadow-xs">
                      📅 {formatFechaLarga(fecha)}
                    </span>
                    <span className="text-xs font-bold text-[#6B7280]">
                      {lista.length} encargo(s)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {lista.map((e, i) => renderOrderCard(e, i))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Modales */}
      <OrderFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        editingEncargo={editingOrder}
      />

      <OrderPaymentsModal
        open={Boolean(paymentsOrder)}
        onClose={() => setPaymentsOrderId(null)}
        encargo={paymentsOrder}
        clienteNombre={paymentsOrder ? clientesMap.get(paymentsOrder.cliente_id)?.nombre : ''}
      />

      <ReceiptImageModal
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrderId(null)}
        encargo={receiptOrder}
        cliente={receiptOrder ? clientesMap.get(receiptOrder.cliente_id) : undefined}
        tasaActual={tasaActual}
      />

      <Modal
        open={Boolean(zoomFotoUrl)}
        onClose={() => setZoomFotoUrl(null)}
        title="Foto de Referencia de la Torta"
        maxWidth="lg"
      >
        {zoomFotoUrl && (
          <img
            src={zoomFotoUrl}
            alt="Referencia ampliada"
            className="w-full max-h-[70vh] object-contain rounded-2xl bg-[#FFF8FA]"
          />
        )}
      </Modal>
    </div>
  );
};
