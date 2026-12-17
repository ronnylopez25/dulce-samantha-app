import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Edit3, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  CategoriaGasto,
  CATEGORIAS_GASTO,
  Gasto,
  MetodoPago,
  METODOS_PAGO,
  Moneda,
} from '../types';
import {
  formatBs,
  formatFechaCorta,
  formatMonthLabel,
  formatNumber,
  formatUSD,
  getMonthKey,
  getTasaActivaValor,
  getTodayISO,
  round2,
} from '../utils/format';
import { HelpButton } from '../components/HelpButton';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';

interface GastosPageProps {
  openNewTrigger?: number;
}

const CAT_COLORS: Record<CategoriaGasto, string> = {
  Ingredientes: 'bg-pink-100 text-[#AD1457] border-pink-200',
  Empaques: 'bg-amber-100 text-amber-900 border-amber-200',
  'Delivery/Transporte': 'bg-violet-100 text-violet-900 border-violet-200',
  Otros: 'bg-gray-100 text-gray-700 border-gray-200',
};

export const GastosPage: React.FC<GastosPageProps> = ({ openNewTrigger = 0 }) => {
  const { gastos, tasas, saveGasto, deleteGasto, showToast } = useApp();
  const today = getTodayISO();
  const tasaActiva = getTasaActivaValor(tasas);

  const [mes, setMes] = useState(getMonthKey(today));
  const [catFiltro, setCatFiltro] = useState<CategoriaGasto | 'todas'>('todas');
  const [search, setSearch] = useState('');

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Gasto | null>(null);
  const [fecha, setFecha] = useState(today);
  const [categoria, setCategoria] = useState<CategoriaGasto>('Ingredientes');
  const [descripcion, setDescripcion] = useState('');
  const [moneda, setMoneda] = useState<Moneda>('BS');
  const [monto, setMonto] = useState('');
  const [tasa, setTasa] = useState(String(tasaActiva));
  const [metodo, setMetodo] = useState<MetodoPago>('Pago Móvil');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  const openModal = (g?: Gasto) => {
    if (g) {
      setEditing(g);
      setFecha(g.fecha);
      setCategoria(g.categoria);
      setDescripcion(g.descripcion);
      setMoneda(g.moneda_original);
      setMonto(String(g.monto_original));
      setTasa(String(g.tasa_cambio));
      setMetodo(g.metodo_pago);
      setNotas(g.notas || '');
    } else {
      setEditing(null);
      setFecha(today);
      setCategoria('Ingredientes');
      setDescripcion('');
      setMoneda('BS');
      setMonto('');
      setTasa(String(tasaActiva));
      setMetodo('Pago Móvil');
      setNotas('');
    }
    setModalOpen(true);
  };

  useEffect(() => {
    if (openNewTrigger > 0) openModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openNewTrigger]);

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>([getMonthKey(today)]);
    gastos.forEach((g) => set.add(getMonthKey(g.fecha)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [gastos, today]);

  const gastosDelMes = useMemo(
    () => gastos.filter((g) => getMonthKey(g.fecha) === mes),
    [gastos, mes]
  );

  const gastosFiltrados = useMemo(() => {
    const q = search.trim().toLowerCase();
    return gastosDelMes
      .filter((g) => {
        if (catFiltro !== 'todas' && g.categoria !== catFiltro) return false;
        if (!q) return true;
        return (
          g.descripcion.toLowerCase().includes(q) ||
          g.categoria.toLowerCase().includes(q) ||
          (g.notas || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [gastosDelMes, catFiltro, search]);

  const resumenMes = useMemo(() => {
    let totalUsd = 0;
    let totalBs = 0;
    const porCat = new Map<CategoriaGasto, number>();
    CATEGORIAS_GASTO.forEach((c) => porCat.set(c, 0));

    gastosDelMes.forEach((g) => {
      totalUsd += g.monto_usd;
      totalBs += g.moneda_original === 'BS' ? g.monto_original : g.monto_usd * (g.tasa_cambio || 1);
      porCat.set(g.categoria, (porCat.get(g.categoria) || 0) + g.monto_usd);
    });

    return {
      totalUsd: round2(totalUsd),
      totalBs: round2(totalBs),
      categorias: CATEGORIAS_GASTO.map((c) => ({
        categoria: c,
        usd: round2(porCat.get(c) || 0),
        pct: totalUsd > 0 ? Math.round(((porCat.get(c) || 0) / totalUsd) * 100) : 0,
      })),
    };
  }, [gastosDelMes]);

  const tasaNum = Number(tasa) > 0 ? Number(tasa) : tasaActiva;
  const montoNum = Number(monto) || 0;
  const equivUsd = moneda === 'USD' ? round2(montoNum) : round2(montoNum / tasaNum);
  const equivBs = moneda === 'BS' ? round2(montoNum) : round2(montoNum * tasaNum);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!descripcion.trim() || !(montoNum > 0)) {
      showToast('Escribe la descripción y un monto válido.', 'error');
      return;
    }
    setSaving(true);
    try {
      await saveGasto({
        id: editing?.id,
        fecha,
        categoria,
        descripcion: descripcion.trim(),
        monto_usd: equivUsd,
        monto_original: round2(montoNum),
        moneda_original: moneda,
        tasa_cambio: tasaNum,
        tipo_tasa: tasas.tasa_activa,
        metodo_pago: metodo,
        notas: notas.trim(),
      });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
            Control de Gastos y Compras 🧾
          </h1>
          <p className="text-sm text-[#6B7280]">
            Anota en segundos tus compras de ingredientes, empaques o delivery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HelpButton
            pantalla="Control de Gastos"
            pasos={[
              {
                emoji: '🛍️',
                titulo: 'Anota cada compra al momento',
                detalle:
                  'Toca "+ Registrar Gasto", elige la categoría (Ingredientes, Empaques, Delivery u Otros) y escribe lo que gastaste en Bs. o $.',
              },
              {
                emoji: '🔒',
                titulo: 'Se guarda con la tasa exacta de ese día',
                detalle:
                  'Así mañana cuando suba o baje el dólar tus gastos del pasado siguen siendo exactos.',
              },
              {
                emoji: '📊',
                titulo: 'Mira en qué se va el dinero',
                detalle:
                  'Las barras de arriba te muestran qué porcentaje de tus gastos del mes fue a ingredientes, empaques o servicios.',
              },
            ]}
          />

          <button
            type="button"
            data-tour="btn-nuevo-gasto"
            onClick={() => openModal()}
            className="btn-cherry px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Registrar Gasto
          </button>
        </div>
      </div>

      {/* Resumen del mes y barras por categoría */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4 card-3d rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div>
            <select
              value={mes}
              onChange={(e) => setMes(e.target.value)}
              className="w-full px-3.5 py-2 rounded-2xl bg-[#FFF8FA] border border-[#F8BBD0] text-sm font-bold text-[#374151]"
            >
              {mesesDisponibles.map((m) => (
                <option key={m} value={m}>
                  📅 {formatMonthLabel(m)}
                </option>
              ))}
            </select>

            <p className="text-xs font-bold uppercase tracking-wide text-[#6B7280] mt-4">
              Total gastado en el mes
            </p>
            <p className="text-3xl font-extrabold text-rose-700 mt-1">
              {formatUSD(resumenMes.totalUsd)}
            </p>
            <p className="text-xs font-semibold text-[#6B7280] mt-0.5">
              {formatBs(resumenMes.totalBs)} (tasa histórica)
            </p>
          </div>
          <p className="text-xs text-[#6B7280]">
            {gastosDelMes.length} compra(s) o gasto(s) registrado(s) este mes.
          </p>
        </div>

        <div className="lg:col-span-8 card-soft rounded-3xl p-5 space-y-3">
          <h3 className="text-sm font-extrabold text-[#374151]">Desglose por categoría</h3>
          <div className="space-y-2.5">
            {resumenMes.categorias.map((c) => (
              <div key={c.categoria} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#374151]">{c.categoria}</span>
                  <span className="font-bold text-[#6B7280]">
                    {formatUSD(c.usd)} ({c.pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-pink-50 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#F48FB1] to-[#D81B60] transition-all duration-500"
                    style={{ width: `${c.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Filtros de categoría y buscador */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatFiltro('todas')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
              catFiltro === 'todas'
                ? 'bg-[#374151] text-white'
                : 'bg-white border border-pink-200 text-[#6B7280]'
            }`}
          >
            Todas
          </button>
          {CATEGORIAS_GASTO.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCatFiltro(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                catFiltro === c
                  ? `${CAT_COLORS[c]} ring-2 ring-pink-300`
                  : 'bg-white border-pink-100 text-[#6B7280]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="relative min-w-[210px] flex-1 max-w-xs">
          <Search className="w-4 h-4 text-[#F48FB1] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar gasto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-2xl bg-white border border-pink-200 text-sm"
          />
        </div>
      </div>

      {/* Lista de Gastos */}
      {gastosFiltrados.length === 0 ? (
        <EmptyState
          type="expense"
          title="No hay gastos registrados en este filtro"
          description="Cuando compres insumos, cajas o pagues un delivery, regístralo aquí para conocer tu ganancia neta real."
          actionLabel="+ Registrar primer gasto"
          onAction={() => openModal()}
        />
      ) : (
        <div className="space-y-2.5">
          {gastosFiltrados.map((g) => (
            <motion.div
              key={g.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="card-soft rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF0F5] text-[#D81B60] flex items-center justify-center shrink-0">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        CAT_COLORS[g.categoria] || CAT_COLORS.Otros
                      }`}
                    >
                      {g.categoria}
                    </span>
                    <span className="text-xs font-semibold text-[#6B7280]">
                      {formatFechaCorta(g.fecha)} · {g.metodo_pago}
                    </span>
                  </div>
                  <p className="font-bold text-sm text-[#374151] mt-1">{g.descripcion}</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Original:{' '}
                    {g.moneda_original === 'BS'
                      ? formatBs(g.monto_original)
                      : formatUSD(g.monto_original)}{' '}
                    · Tasa guardada: Bs. {formatNumber(g.tasa_cambio)}
                    {g.notas ? ` · ${g.notas}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-pink-50">
                <div className="text-right">
                  <p className="font-extrabold text-base text-rose-700">
                    -{formatUSD(g.monto_usd)}
                  </p>
                  <p className="text-[11px] text-[#6B7280]">
                    {formatBs(
                      g.moneda_original === 'BS' ? g.monto_original : g.monto_usd * g.tasa_cambio
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openModal(g)}
                    className="p-2 rounded-xl text-[#6B7280] hover:bg-pink-50 hover:text-[#D81B60] cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('¿Eliminar este gasto?')) deleteGasto(g.id);
                    }}
                    className="p-2 rounded-xl text-[#6B7280] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modal Gasto */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar Gasto' : 'Registrar Gasto Rápido 🧾'}
        subtitle="Guarda automáticamente la tasa del día"
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Fecha *</label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Categoría *</label>
              <select
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as CategoriaGasto)}
                className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold bg-white"
              >
                {CATEGORIAS_GASTO.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Descripción *</label>
            <input
              type="text"
              data-tour="gasto-desc"
              required
              placeholder="Ej: Cartón de huevos, 2 kg de harina y cajas para tortas"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Moneda</label>
              <select
                value={moneda}
                onChange={(e) => setMoneda(e.target.value as Moneda)}
                className="w-full px-2.5 py-2.5 rounded-xl border border-pink-200 text-sm font-bold bg-[#FFF8FA]"
              >
                <option value="BS">Bs.</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Monto *</label>
              <input
                type="number"
                data-tour="gasto-monto"
                step="0.01"
                min="0.01"
                required
                placeholder={moneda === 'USD' ? '12.50' : '800'}
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Tasa (Bs.)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={tasa}
                onChange={(e) => setTasa(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-bold"
              />
            </div>
          </div>

          {montoNum > 0 && (
            <div className="p-3 rounded-2xl bg-[#FFF8FA] border border-pink-200 text-xs flex items-center justify-between">
              <span className="text-[#6B7280]">Equivalente histórico guardado:</span>
              <strong className="text-[#C2185B]">
                {formatUSD(equivUsd)} · {formatBs(equivBs)}
              </strong>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Método de pago</label>
              <select
                value={metodo}
                onChange={(e) => setMetodo(e.target.value as MetodoPago)}
                className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold bg-white"
              >
                {METODOS_PAGO.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Nota (opcional)</label>
              <input
                type="text"
                placeholder="Ej: Mercado, factura..."
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#6B7280] hover:bg-gray-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-tour="gasto-guardar"
              disabled={saving}
              className="btn-cherry px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar Gasto'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
