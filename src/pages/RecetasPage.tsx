import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calculator,
  ChefHat,
  Edit3,
  Package,
  Plus,
  Scale,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Ingrediente,
  Moneda,
  Receta,
  RecetaIngrediente,
  UnidadMedida,
  UNIDADES_MEDIDA,
} from '../types';
import { calcularCostoReceta, calcularCostoUnitarioIngrediente } from '../utils/calculations';
import {
  formatBs,
  formatNumber,
  formatUSD,
  getTasaActivaValor,
  round2,
  round4,
} from '../utils/format';
import { HelpButton } from '../components/HelpButton';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';

export const RecetasPage: React.FC = () => {
  const {
    ingredientes,
    recetas,
    tasas,
    saveIngrediente,
    deleteIngrediente,
    saveReceta,
    deleteReceta,
    seedBaseIngredientes,
    showToast,
  } = useApp();

  const tasaActual = getTasaActivaValor(tasas);
  const [tab, setTab] = useState<'recetas' | 'ingredientes'>('recetas');
  const [search, setSearch] = useState('');

  // Escala por receta (0.5x, 1x, 1.5x, 2x o personalizada)
  const [escalas, setEscalas] = useState<Record<string, number>>({});

  // Modal Ingrediente
  const [ingModalOpen, setIngModalOpen] = useState(false);
  const [editingIng, setEditingIng] = useState<Ingrediente | null>(null);
  const [ingNombre, setIngNombre] = useState('');
  const [ingUnidad, setIngUnidad] = useState<UnidadMedida>('g');
  const [ingPresentacion, setIngPresentacion] = useState('1000');
  const [ingMoneda, setIngMoneda] = useState<Moneda>('USD');
  const [ingPrecio, setIngPrecio] = useState('');
  const [ingNotas, setIngNotas] = useState('');
  const [savingIng, setSavingIng] = useState(false);

  // Modal Receta
  const [recModalOpen, setRecModalOpen] = useState(false);
  const [editingRec, setEditingRec] = useState<Receta | null>(null);
  const [recNombre, setRecNombre] = useState('');
  const [recDesc, setRecDesc] = useState('');
  const [recPorciones, setRecPorciones] = useState('12-15 porciones');
  const [recTipoInd, setRecTipoInd] = useState<'porcentaje' | 'fijo'>('porcentaje');
  const [recValInd, setRecValInd] = useState('0');
  const [recEmpaque, setRecEmpaque] = useState('1.5');
  const [recMargen, setRecMargen] = useState('80');
  const [recUsarManual, setRecUsarManual] = useState(false);
  const [recPrecioManual, setRecPrecioManual] = useState('');
  const [recItems, setRecItems] = useState<RecetaIngrediente[]>([]);
  const [savingRec, setSavingRec] = useState(false);

  const openIngModal = (ing?: Ingrediente) => {
    if (ing) {
      setEditingIng(ing);
      setIngNombre(ing.nombre);
      setIngUnidad(ing.unidad);
      setIngPresentacion(String(ing.presentacion_cantidad));
      setIngMoneda('USD');
      setIngPrecio(String(ing.precio_usd));
      setIngNotas(ing.notas || '');
    } else {
      setEditingIng(null);
      setIngNombre('');
      setIngUnidad('g');
      setIngPresentacion('1000');
      setIngMoneda('USD');
      setIngPrecio('');
      setIngNotas('');
    }
    setIngModalOpen(true);
  };

  const handleSaveIng = async (e: React.FormEvent) => {
    e.preventDefault();
    const pres = Number(ingPresentacion);
    const prec = Number(ingPrecio);
    if (!ingNombre.trim() || !(pres > 0) || !(prec >= 0)) {
      showToast('Completa los campos del ingrediente correctamente.', 'error');
      return;
    }
    const precioUsd = ingMoneda === 'USD' ? round4(prec) : round4(prec / tasaActual);
    setSavingIng(true);
    try {
      await saveIngrediente({
        id: editingIng?.id,
        nombre: ingNombre.trim(),
        unidad: ingUnidad,
        presentacion_cantidad: pres,
        precio_usd: precioUsd,
        precio_original: round4(prec),
        moneda_original: ingMoneda,
        tasa_cambio: tasaActual,
        notas: ingNotas.trim(),
      });
      setIngModalOpen(false);
    } finally {
      setSavingIng(false);
    }
  };

  const openRecModal = (rec?: Receta) => {
    if (rec) {
      setEditingRec(rec);
      setRecNombre(rec.nombre);
      setRecDesc(rec.descripcion || '');
      setRecPorciones(rec.porciones || '1 torta');
      setRecTipoInd(rec.tipo_costo_indirecto);
      setRecValInd(String(rec.costo_indirecto_valor));
      setRecEmpaque(String(rec.costo_empaque_usd));
      setRecMargen(String(rec.margen_ganancia_pct));
      setRecUsarManual(rec.usar_precio_manual);
      setRecPrecioManual(
        rec.precio_venta_manual_usd != null ? String(rec.precio_venta_manual_usd) : ''
      );
      setRecItems(rec.ingredientes.map((i) => ({ ...i })));
    } else {
      setEditingRec(null);
      setRecNombre('');
      setRecDesc('');
      setRecPorciones('12-15 porciones');
      setRecTipoInd('porcentaje');
      setRecValInd('0');
      setRecEmpaque('1.50');
      setRecMargen('80');
      setRecUsarManual(false);
      setRecPrecioManual('');
      setRecItems(
        ingredientes.length > 0
          ? [{ ingrediente_id: ingredientes[0].id, cantidad: 250 }]
          : []
      );
    }
    setRecModalOpen(true);
  };

  // Previsualización en vivo dentro del modal de Receta
  const previewCalculo = useMemo(() => {
    const tempReceta: Receta = {
      id: 'preview',
      nombre: recNombre,
      descripcion: recDesc,
      porciones: recPorciones,
      tipo_costo_indirecto: recTipoInd,
      costo_indirecto_valor: Number(recValInd) || 0,
      costo_empaque_usd: Number(recEmpaque) || 0,
      margen_ganancia_pct: Number(recMargen) || 0,
      precio_venta_manual_usd: recPrecioManual ? Number(recPrecioManual) : null,
      usar_precio_manual: recUsarManual,
      activa: true,
      ingredientes: recItems.filter((i) => i.ingrediente_id && i.cantidad > 0),
    };
    return calcularCostoReceta(tempReceta, ingredientes, 1);
  }, [
    recNombre,
    recDesc,
    recPorciones,
    recTipoInd,
    recValInd,
    recEmpaque,
    recMargen,
    recPrecioManual,
    recUsarManual,
    recItems,
    ingredientes,
  ]);

  const handleSaveRec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recNombre.trim()) {
      showToast('Escribe el nombre de la torta o postre.', 'error');
      return;
    }
    // Consolidar ingredientes duplicados sumando cantidades
    const map = new Map<string, number>();
    for (const item of recItems) {
      if (!item.ingrediente_id || !(item.cantidad > 0)) continue;
      map.set(item.ingrediente_id, (map.get(item.ingrediente_id) || 0) + Number(item.cantidad));
    }
    const cleanItems: RecetaIngrediente[] = Array.from(map.entries()).map(
      ([ingrediente_id, cantidad]) => ({ ingrediente_id, cantidad })
    );

    setSavingRec(true);
    try {
      await saveReceta(
        {
          id: editingRec?.id,
          nombre: recNombre.trim(),
          descripcion: recDesc.trim(),
          porciones: recPorciones.trim() || '1 torta',
          tipo_costo_indirecto: recTipoInd,
          costo_indirecto_valor: Number(recValInd) || 0,
          costo_empaque_usd: Number(recEmpaque) || 0,
          margen_ganancia_pct: Number(recMargen) || 0,
          precio_venta_manual_usd: recUsarManual ? Number(recPrecioManual) || 0 : null,
          usar_precio_manual: recUsarManual,
          activa: true,
        },
        cleanItems
      );
      setRecModalOpen(false);
    } finally {
      setSavingRec(false);
    }
  };

  const q = search.trim().toLowerCase();
  const recetasFiltradas = recetas.filter(
    (r) =>
      !q ||
      r.nombre.toLowerCase().includes(q) ||
      (r.descripcion || '').toLowerCase().includes(q)
  );
  const ingredientesFiltrados = ingredientes.filter(
    (i) => !q || i.nombre.toLowerCase().includes(q) || (i.notas || '').toLowerCase().includes(q)
  );

  const getEscala = (recId: string) => escalas[recId] ?? 1;
  const setEscala = (recId: string, val: number) => {
    if (val > 0 && val <= 20) {
      setEscalas((prev) => ({ ...prev, [recId]: val }));
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#374151]">
            Calculadora de Costos y Recetas 🧁
          </h1>
          <p className="text-sm text-[#6B7280]">
            Sin inventario estricto: actualiza el precio de un insumo y todas tus tortas se recalculan solas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <HelpButton
            pantalla="Calculadora de Costos y Recetas"
            pasos={[
              {
                emoji: '🥚',
                titulo: '1. Registra tus ingredientes',
                detalle:
                  'En la pestaña "Ingredientes", anota tus insumos (harina, huevos, queso, azúcar) con el tamaño del empaque y cuánto cuesta hoy en $ o Bs.',
              },
              {
                emoji: '🎂',
                titulo: '2. Arma tus recetas',
                detalle:
                  'Crea cada torta, pon cuántos gramos o unidades lleva, suma el empaque y elige tu margen de ganancia (o pon tu precio final).',
              },
              {
                emoji: '⚖️',
                titulo: '3. Escala en 1 clic (0.5x, 1.5x, 2x)',
                detalle:
                  'Usa los botones de escala en cada receta para saber al instante cuánto cuesta hacer media torta o el doble sin duplicar recetas.',
              },
              {
                emoji: '✨',
                titulo: '4. Actualización automática en cascada',
                detalle:
                  'Si mañana sube el cartón de huevos, solo cambias ese precio una vez y todas las recetas que usan huevos se actualizan automáticamente.',
              },
            ]}
          />

          <button
            type="button"
            data-tour="btn-nuevo-receta-o-ing"
            onClick={() => (tab === 'recetas' ? openRecModal() : openIngModal())}
            className="btn-cherry px-4 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {tab === 'recetas' ? 'Nueva Receta' : 'Nuevo Ingrediente'}
          </button>

          {tab === 'ingredientes' && (
            <button
              type="button"
              onClick={seedBaseIngredientes}
              className="btn-pastel px-3.5 py-2.5 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              title="Cargar ingredientes esenciales de repostería con precios estimados"
            >
              <Sparkles className="w-4 h-4" /> Cargar lista base
            </button>
          )}
        </div>
      </div>

      {/* Sub-pestañas + Buscador */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-2xl bg-white border border-[#F8BBD0] shadow-xs">
          <button
            type="button"
            data-tour="tab-recetas"
            onClick={() => setTab('recetas')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              tab === 'recetas'
                ? 'bg-[#D81B60] text-white'
                : 'text-[#6B7280] hover:text-[#374151]'
            }`}
          >
            <ChefHat className="w-4 h-4" /> Recetas / Catálogo ({recetas.length})
          </button>
          <button
            type="button"
            data-tour="tab-ingredientes"
            onClick={() => setTab('ingredientes')}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
              tab === 'ingredientes'
                ? 'bg-[#D81B60] text-white'
                : 'text-[#6B7280] hover:text-[#374151]'
            }`}
          >
            <Package className="w-4 h-4" /> Ingredientes ({ingredientes.length})
          </button>
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="w-4 h-4 text-[#F48FB1] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={tab === 'recetas' ? 'Buscar receta...' : 'Buscar ingrediente...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-pink-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#F48FB1]"
          />
        </div>
      </div>

      {/* VISTA RECETAS */}
      {tab === 'recetas' ? (
        recetasFiltradas.length === 0 ? (
          <EmptyState
            type="recipe"
            title="Aún no tienes recetas registradas"
            description="Crea tus tortas y postres favoritos para saber exactamente cuánto te cuesta producir cada uno y cuánto ganas."
            actionLabel="+ Crear primera receta"
            onAction={() => openRecModal()}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {recetasFiltradas.map((receta, rIdx) => {
              const escala = getEscala(receta.id);
              const calc = calcularCostoReceta(receta, ingredientes, escala);

              return (
                <motion.div
                  key={receta.id}
                  data-tour={rIdx === 0 ? 'receta-card-first' : undefined}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="card-3d rounded-3xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-lg text-[#374151] leading-snug">
                          🎂 {receta.nombre}
                        </h3>
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          {receta.porciones} {receta.descripcion ? `· ${receta.descripcion}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openRecModal(receta)}
                          className="p-2 rounded-xl text-[#6B7280] hover:bg-pink-50 hover:text-[#D81B60] cursor-pointer"
                          title="Editar receta"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`¿Eliminar la receta "${receta.nombre}"?`)) {
                              deleteReceta(receta.id);
                            }
                          }}
                          className="p-2 rounded-xl text-[#6B7280] hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Eliminar receta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Escalador Rápido */}
                    <div className="p-3 rounded-2xl bg-[#FFF8FA] border border-pink-100 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#C2185B] inline-flex items-center gap-1">
                        <Scale className="w-3.5 h-3.5" /> Escalar receta:
                      </span>
                      <div className="flex items-center gap-1 flex-wrap">
                        {[0.5, 1, 1.5, 2].map((factor) => (
                          <button
                            key={factor}
                            type="button"
                            data-tour={rIdx === 0 && factor === 2 ? 'receta-scale-2x' : undefined}
                            onClick={() => setEscala(receta.id, factor)}
                            className={`px-2.5 py-1 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                              escala === factor
                                ? 'bg-[#D81B60] text-white shadow-xs'
                                : 'bg-white border border-pink-200 text-[#374151] hover:bg-pink-50'
                            }`}
                          >
                            {factor}x
                          </button>
                        ))}
                        <input
                          type="number"
                          step="0.25"
                          min="0.25"
                          max="10"
                          value={escala}
                          onChange={(e) => setEscala(receta.id, Number(e.target.value) || 1)}
                          className="w-16 px-2 py-1 rounded-xl border border-pink-200 bg-white text-xs font-bold text-center"
                          title="Escala personalizada"
                        />
                      </div>
                    </div>

                    {/* Ingredientes escalados */}
                    <div className="space-y-1 max-h-44 overflow-y-auto pr-1">
                      {calc.detalleIngredientes.map((d) => (
                        <div
                          key={d.ingrediente.id}
                          className="flex items-center justify-between text-xs py-1 border-b border-pink-50"
                        >
                          <span className="text-[#374151]">
                            • {d.ingrediente.nombre}{' '}
                            <strong className="text-[#C2185B]">
                              ({formatNumber(d.cantidadEscalada)} {d.ingrediente.unidad})
                            </strong>
                          </span>
                          <span className="font-semibold text-[#6B7280]">
                            {formatUSD(d.costoUsd)}
                          </span>
                        </div>
                      ))}
                      {(calc.costoIndirectoUsd > 0 || calc.costoEmpaqueUsd > 0) && (
                        <div className="flex items-center justify-between text-xs py-1 text-[#6B7280]">
                          <span>
                            •{' '}
                            {calc.costoIndirectoUsd > 0
                              ? `Mano de obra / extras (${
                                  receta.tipo_costo_indirecto === 'porcentaje'
                                    ? `${receta.costo_indirecto_valor}%`
                                    : 'fijo'
                                }) + Empaque`
                              : 'Empaque / Caja / Base'}
                          </span>
                          <span className="font-semibold">
                            {formatUSD(calc.costoIndirectoUsd + calc.costoEmpaqueUsd)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Totales de costo, precio y ganancia */}
                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-pink-100">
                    <div className="p-2.5 rounded-2xl bg-gray-50 border border-gray-200 text-center">
                      <p className="text-[10px] font-bold uppercase text-[#6B7280]">Costo Total</p>
                      <p className="text-sm font-extrabold text-[#374151] mt-0.5">
                        {formatUSD(calc.costoTotalUsd)}
                      </p>
                      <p className="text-[10px] text-[#6B7280]">
                        {formatBs(calc.costoTotalUsd * tasaActual)}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-[#FFF0F5] border border-[#F8BBD0] text-center">
                      <p className="text-[10px] font-bold uppercase text-[#C2185B]">
                        Precio Venta
                      </p>
                      <p className="text-sm font-extrabold text-[#C2185B] mt-0.5">
                        {formatUSD(calc.precioFinalUsd)}
                      </p>
                      <p className="text-[10px] text-[#6B7280]">
                        {formatBs(calc.precioFinalUsd * tasaActual)}
                      </p>
                    </div>

                    <div className="p-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                      <p className="text-[10px] font-bold uppercase text-emerald-800">
                        Ganancia Neta
                      </p>
                      <p className="text-sm font-extrabold text-emerald-700 mt-0.5">
                        {formatUSD(calc.gananciaNetaUsd)}
                      </p>
                      <p className="text-[10px] text-emerald-700 font-semibold">
                        +{calc.margenRealPct}% · {formatBs(calc.gananciaNetaUsd * tasaActual)}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )
      ) : (
        /* VISTA INGREDIENTES */
        ingredientesFiltrados.length === 0 ? (
          <EmptyState
            type="recipe"
            title="Registra tus insumos y materiales"
            description="Anota harina, huevos, azúcar, queso, cajas y bases con su precio actual. Cuando un precio suba, edítalo aquí y tus recetas se actualizarán solas."
            actionLabel="+ Agregar primer ingrediente"
            onAction={() => openIngModal()}
          />
        ) : (
          <div className="card-soft rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FFF8FA] border-b border-pink-100 text-[11px] font-extrabold uppercase tracking-wide text-[#C2185B]">
                    <th className="py-3.5 px-4">Ingrediente / Material</th>
                    <th className="py-3.5 px-4">Presentación</th>
                    <th className="py-3.5 px-4">Precio actual</th>
                    <th className="py-3.5 px-4">Costo por unidad</th>
                    <th className="py-3.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100 text-sm">
                  {ingredientesFiltrados.map((ing) => {
                    const unitCost = calcularCostoUnitarioIngrediente(ing);
                    return (
                      <tr key={ing.id} className="hover:bg-[#FFF8FA]/60 transition">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-[#374151]">{ing.nombre}</p>
                          {ing.notas && <p className="text-xs text-[#6B7280]">{ing.notas}</p>}
                        </td>
                        <td className="py-3.5 px-4 text-xs font-semibold text-[#6B7280]">
                          {formatNumber(ing.presentacion_cantidad)} {ing.unidad}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-extrabold text-[#374151]">
                            {formatUSD(ing.precio_usd)}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            {formatBs(ing.precio_usd * tasaActual)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#6B7280]">
                          ${unitCost.toFixed(4)} / {ing.unidad}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openIngModal(ing)}
                              className="px-2.5 py-1.5 rounded-xl bg-pink-50 text-[#C2185B] hover:bg-pink-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" /> Actualizar precio
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`¿Eliminar "${ing.nombre}"?`)) {
                                  deleteIngrediente(ing.id);
                                }
                              }}
                              className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* MODAL INGREDIENTE */}
      <Modal
        open={ingModalOpen}
        onClose={() => setIngModalOpen(false)}
        title={editingIng ? 'Actualizar Ingrediente' : 'Nuevo Ingrediente / Material'}
        subtitle="Si actualizas el precio aquí, todas las recetas que lo usen se recalcularán automáticamente"
        maxWidth="md"
      >
        <form onSubmit={handleSaveIng} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Nombre *</label>
            <input
              type="text"
              data-tour="ing-nombre"
              required
              placeholder="Ej: Harina de trigo, Cartón de huevos, Queso blanco..."
              value={ingNombre}
              onChange={(e) => setIngNombre(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">
                Presentación de compra *
              </label>
              <input
                type="number"
                data-tour="ing-presentacion"
                step="0.01"
                min="0.01"
                required
                placeholder="Ej: 1000 o 30"
                value={ingPresentacion}
                onChange={(e) => setIngPresentacion(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Unidad *</label>
              <select
                value={ingUnidad}
                onChange={(e) => setIngUnidad(e.target.value as UnidadMedida)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold bg-white"
              >
                {UNIDADES_MEDIDA.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">
                Ingresar precio en:
              </label>
              <select
                value={ingMoneda}
                onChange={(e) => setIngMoneda(e.target.value as Moneda)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm font-bold bg-[#FFF8FA]"
              >
                <option value="USD">Dólares ($)</option>
                <option value="BS">Bolívares (Bs.)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">
                Precio actual ({ingMoneda === 'USD' ? '$' : 'Bs.'}) *
              </label>
              <input
                type="number"
                data-tour="ing-precio"
                step="0.01"
                min="0"
                required
                placeholder={ingMoneda === 'USD' ? 'Ej: 5.50' : 'Ej: 350'}
                value={ingPrecio}
                onChange={(e) => setIngPrecio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm font-bold"
              />
            </div>
          </div>

          {Number(ingPrecio) > 0 && (
            <div className="p-3 rounded-2xl bg-pink-50 border border-pink-200 text-xs text-[#AD1457] flex items-center justify-between">
              <span>Equivalente guardado en dólares:</span>
              <strong className="text-sm">
                {formatUSD(
                  ingMoneda === 'USD'
                    ? Number(ingPrecio)
                    : round2(Number(ingPrecio) / tasaActual)
                )}
              </strong>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Notas (opcional)</label>
            <input
              type="text"
              placeholder="Ej: Marca preferida o proveedor"
              value={ingNotas}
              onChange={(e) => setIngNotas(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIngModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#6B7280] hover:bg-gray-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              data-tour="ing-guardar"
              disabled={savingIng}
              className="btn-cherry px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              {savingIng ? 'Guardando...' : 'Guardar Ingrediente'}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL RECETA */}
      <Modal
        open={recModalOpen}
        onClose={() => setRecModalOpen(false)}
        title={editingRec ? `Editar Receta: ${editingRec.nombre}` : 'Nueva Receta / Producto 🎂'}
        subtitle="Calcula costo real, margen de ganancia y precio sugerido al instante"
        maxWidth="xl"
      >
        <form onSubmit={handleSaveRec} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-[#374151] mb-1">
                Nombre del producto / torta *
              </label>
              <input
                type="text"
                required
                placeholder="Ej: Torta con Quesito (1 kg)"
                value={recNombre}
                onChange={(e) => setRecNombre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">Porciones</label>
              <input
                type="text"
                placeholder="Ej: 12-15 porciones"
                value={recPorciones}
                onChange={(e) => setRecPorciones(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Descripción breve (opcional)
            </label>
            <input
              type="text"
              placeholder="Ej: Bizcocho húmedo con cubierta de quesito y leche condensada"
              value={recDesc}
              onChange={(e) => setRecDesc(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 text-sm"
            />
          </div>

          {/* Ingredientes de la receta */}
          <div className="p-4 rounded-2xl bg-[#FFF8FA] border border-pink-100 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold uppercase tracking-wide text-[#C2185B]">
                Ingredientes que lleva esta receta
              </label>
              <button
                type="button"
                onClick={() => {
                  if (ingredientes.length === 0) {
                    showToast('Primero agrega ingredientes en la pestaña "Ingredientes".', 'info');
                    return;
                  }
                  setRecItems((prev) => [
                    ...prev,
                    { ingrediente_id: ingredientes[0].id, cantidad: 100 },
                  ]);
                }}
                className="btn-pastel px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Agregar ingrediente
              </button>
            </div>

            {recItems.length === 0 ? (
              <p className="text-xs text-[#6B7280] py-2">
                Aún no has agregado ingredientes. Pulsa "+ Agregar ingrediente".
              </p>
            ) : (
              <div className="space-y-2">
                {recItems.map((row, idx) => {
                  const ing = ingredientes.find((i) => i.id === row.ingrediente_id);
                  return (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                      <select
                        value={row.ingrediente_id}
                        onChange={(e) =>
                          setRecItems((prev) =>
                            prev.map((it, i) =>
                              i === idx ? { ...it, ingrediente_id: e.target.value } : it
                            )
                          )
                        }
                        className="col-span-7 px-3 py-2 rounded-xl border border-pink-200 bg-white text-xs font-semibold"
                      >
                        {ingredientes.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.nombre} ({opt.unidad})
                          </option>
                        ))}
                      </select>

                      <div className="col-span-4 relative">
                        <input
                          type="number"
                          step="0.1"
                          min="0.1"
                          value={row.cantidad}
                          onChange={(e) =>
                            setRecItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, cantidad: Number(e.target.value) || 0 } : it
                              )
                            )
                          }
                          className="w-full px-3 py-2 pr-10 rounded-xl border border-pink-200 bg-white text-xs font-bold"
                        />
                        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#6B7280]">
                          {ing?.unidad || ''}
                        </span>
                      </div>

                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setRecItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Indirectos, Empaque y Ganancia */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">
                Mano de obra / Extras (opc.)
              </label>
              <div className="flex gap-1.5">
                <select
                  value={recTipoInd}
                  onChange={(e) => setRecTipoInd(e.target.value as 'porcentaje' | 'fijo')}
                  className="px-2 py-2 rounded-xl border border-pink-200 text-xs font-bold bg-[#FFF8FA]"
                >
                  <option value="porcentaje">%</option>
                  <option value="fijo">$ Fijo</option>
                </select>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={recValInd}
                  onChange={(e) => setRecValInd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">
                Empaque / Caja / Base ($)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={recEmpaque}
                onChange={(e) => setRecEmpaque(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#374151] mb-1">
                Margen deseado (%)
              </label>
              <div className="flex gap-1">
                <input
                  type="number"
                  step="5"
                  min="0"
                  value={recMargen}
                  onChange={(e) => {
                    setRecMargen(e.target.value);
                    setRecUsarManual(false);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs font-bold"
                />
                {[50, 70, 100].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setRecMargen(String(m));
                      setRecUsarManual(false);
                    }}
                    className="px-2 py-1 rounded-lg bg-pink-50 text-[#C2185B] text-[11px] font-bold hover:bg-pink-100 cursor-pointer"
                  >
                    {m}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Precio Manual opcional */}
          <div className="p-3.5 rounded-2xl border border-pink-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-bold text-[#374151] cursor-pointer">
              <input
                type="checkbox"
                checked={recUsarManual}
                onChange={(e) => setRecUsarManual(e.target.checked)}
                className="w-4 h-4 accent-[#D81B60]"
              />
              Prefiero escribir un precio final manual ($)
            </label>
            {recUsarManual && (
              <input
                type="number"
                step="0.5"
                min="0"
                placeholder="Ej: 22.00"
                value={recPrecioManual}
                onChange={(e) => setRecPrecioManual(e.target.value)}
                className="w-full sm:w-36 px-3 py-2 rounded-xl border border-[#D81B60] text-sm font-extrabold text-[#C2185B]"
              />
            )}
          </div>

          {/* Resultado en vivo */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF0F5] via-white to-emerald-50 border border-[#F8BBD0] grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[11px] font-bold text-[#6B7280] inline-flex items-center gap-1">
                <Calculator className="w-3.5 h-3.5" /> Costo Producción
              </p>
              <p className="text-lg font-extrabold text-[#374151]">
                {formatUSD(previewCalculo.costoTotalUsd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#C2185B]">Precio Final</p>
              <p className="text-lg font-extrabold text-[#C2185B]">
                {formatUSD(previewCalculo.precioFinalUsd)}
              </p>
              <p className="text-[11px] text-[#6B7280]">
                {formatBs(previewCalculo.precioFinalUsd * tasaActual)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-emerald-700 inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Ganancia Neta
              </p>
              <p className="text-lg font-extrabold text-emerald-700">
                {formatUSD(previewCalculo.gananciaNetaUsd)}
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold">
                {previewCalculo.margenRealPct}%
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRecModalOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#6B7280] hover:bg-gray-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={savingRec}
              className="btn-cherry px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
            >
              {savingRec ? 'Guardando...' : 'Guardar Receta'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
