import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Image as ImageIcon,
  Plus,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Encargo,
  EncargoItem,
  EstadoEncargo,
  ESTADOS_ENCARGO,
  MetodoPago,
  METODOS_PAGO,
  Moneda,
} from '../types';
import { calcularCostoReceta } from '../utils/calculations';
import {
  formatBs,
  formatUSD,
  getTasaActivaValor,
  getTodayISO,
  round2,
} from '../utils/format';
import { Modal } from './Modal';

interface OrderFormModalProps {
  open: boolean;
  onClose: () => void;
  editingEncargo?: Encargo | null;
}

export const OrderFormModal: React.FC<OrderFormModalProps> = ({
  open,
  onClose,
  editingEncargo,
}) => {
  const {
    clientes,
    recetas,
    ingredientes,
    tasas,
    saveCliente,
    saveEncargo,
    uploadFotoReferencia,
    showToast,
  } = useApp();

  const tasaDefault = getTasaActivaValor(tasas);

  // Estado formulario
  const [clienteId, setClienteId] = useState('');
  const [creatingClient, setCreatingClient] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTelefono, setNuevoTelefono] = useState('');

  const [fechaEntrega, setFechaEntrega] = useState(getTodayISO());
  const [horaEntrega, setHoraEntrega] = useState('15:00');
  const [estado, setEstado] = useState<EstadoEncargo>('pendiente');
  const [detalles, setDetalles] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [uploadingFoto, setUploadingFoto] = useState(false);

  const [tasaUsada, setTasaUsada] = useState(String(tasaDefault));
  const [items, setItems] = useState<EncargoItem[]>([]);

  // Abono inicial opcional (solo al crear nuevo encargo)
  const [registrarAbono, setRegistrarAbono] = useState(false);
  const [abonoMonto, setAbonoMonto] = useState('');
  const [abonoMoneda, setAbonoMoneda] = useState<Moneda>('USD');
  const [abonoMetodo, setAbonoMetodo] = useState<MetodoPago>('Pago Móvil');
  const [abonoRef, setAbonoRef] = useState('');

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingEncargo) {
      setClienteId(editingEncargo.cliente_id);
      setFechaEntrega(editingEncargo.fecha_entrega);
      setHoraEntrega(editingEncargo.hora_entrega || '15:00');
      setEstado(editingEncargo.estado);
      setDetalles(editingEncargo.detalles || '');
      setFotoUrl(editingEncargo.foto_referencia_url || '');
      setTasaUsada(String(editingEncargo.tasa_cambio || tasaDefault));
      setItems(
        editingEncargo.items.length > 0
          ? editingEncargo.items.map((it) => ({ ...it }))
          : [
              {
                receta_id: null,
                nombre_producto: '',
                cantidad: 1,
                escala: 1,
                precio_unitario_usd: 0,
                costo_unitario_usd: 0,
                notas_item: '',
              },
            ]
      );
      setRegistrarAbono(false);
    } else {
      setClienteId(clientes[0]?.id || '');
      setFechaEntrega(getTodayISO());
      setHoraEntrega('15:00');
      setEstado('pendiente');
      setDetalles('');
      setFotoUrl('');
      setTasaUsada(String(tasaDefault));
      setCreatingClient(clientes.length === 0);
      setNuevoNombre('');
      setNuevoTelefono('');
      setRegistrarAbono(false);
      setAbonoMonto('');
      setAbonoMoneda('USD');
      setAbonoMetodo('Pago Móvil');
      setAbonoRef('');

      if (recetas.length > 0) {
        const first = recetas[0];
        const calc = calcularCostoReceta(first, ingredientes, 1);
        setItems([
          {
            receta_id: first.id,
            nombre_producto: first.nombre,
            cantidad: 1,
            escala: 1,
            precio_unitario_usd: calc.precioFinalUsd,
            costo_unitario_usd: calc.costoTotalUsd,
            notas_item: '',
          },
        ]);
      } else {
        setItems([
          {
            receta_id: null,
            nombre_producto: '',
            cantidad: 1,
            escala: 1,
            precio_unitario_usd: 0,
            costo_unitario_usd: 0,
            notas_item: '',
          },
        ]);
      }
    }
  }, [open, editingEncargo, clientes, recetas, ingredientes, tasaDefault]);

  const totales = useMemo(() => {
    const totalUsd = round2(
      items.reduce((acc, it) => acc + (Number(it.precio_unitario_usd) || 0) * (Number(it.cantidad) || 0), 0)
    );
    const costoUsd = round2(
      items.reduce((acc, it) => acc + (Number(it.costo_unitario_usd) || 0) * (Number(it.cantidad) || 0), 0)
    );
    const gananciaUsd = round2(totalUsd - costoUsd);
    const tasaNum = Number(tasaUsada) > 0 ? Number(tasaUsada) : tasaDefault;
    return {
      totalUsd,
      totalBs: round2(totalUsd * tasaNum),
      costoUsd,
      gananciaUsd,
      tasaNum,
    };
  }, [items, tasaUsada, tasaDefault]);

  const handleSelectReceta = (index: number, recetaId: string) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== index) return it;
        if (!recetaId) {
          return { ...it, receta_id: null };
        }
        const rec = recetas.find((r) => r.id === recetaId);
        if (!rec) return it;
        const escala = it.escala || 1;
        const calc = calcularCostoReceta(rec, ingredientes, escala);
        return {
          ...it,
          receta_id: rec.id,
          nombre_producto: rec.nombre,
          precio_unitario_usd: calc.precioFinalUsd,
          costo_unitario_usd: calc.costoTotalUsd,
        };
      })
    );
  };

  const handleScaleChange = (index: number, nuevaEscala: number) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== index) return it;
        if (it.receta_id) {
          const rec = recetas.find((r) => r.id === it.receta_id);
          if (rec) {
            const calc = calcularCostoReceta(rec, ingredientes, nuevaEscala);
            return {
              ...it,
              escala: nuevaEscala,
              precio_unitario_usd: calc.precioFinalUsd,
              costo_unitario_usd: calc.costoTotalUsd,
            };
          }
        }
        return { ...it, escala: nuevaEscala };
      })
    );
  };

  const updateItem = (index: number, patch: Partial<EncargoItem>) => {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  };

  const addItemRow = () => {
    setItems((prev) => [
      ...prev,
      {
        receta_id: null,
        nombre_producto: '',
        cantidad: 1,
        escala: 1,
        precio_unitario_usd: 0,
        costo_unitario_usd: 0,
        notas_item: '',
      },
    ]);
  };

  const removeItemRow = (index: number) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      showToast('La imagen es muy pesada (máx. 6 MB).', 'error');
      return;
    }
    setUploadingFoto(true);
    try {
      const url = await uploadFotoReferencia(file);
      setFotoUrl(url);
      showToast('Foto de referencia cargada 📸');
    } catch {
      showToast('No se pudo subir la imagen.', 'error');
    } finally {
      setUploadingFoto(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((it) => it.nombre_producto.trim().length > 0);
    if (validItems.length === 0) {
      showToast('Agrega al menos una torta o producto al encargo.', 'error');
      return;
    }

    setSaving(true);
    try {
      let finalClienteId = clienteId;
      if (creatingClient || !finalClienteId) {
        if (!nuevoNombre.trim()) {
          showToast('Escribe el nombre del cliente.', 'error');
          setSaving(false);
          return;
        }
        const created = await saveCliente({
          nombre: nuevoNombre.trim(),
          telefono: nuevoTelefono.trim(),
          direccion: '',
          notas: '',
        });
        finalClienteId = created.id;
      }

      const tasaNum = Number(tasaUsada) > 0 ? Number(tasaUsada) : tasaDefault;

      let abonoInicial = undefined;
      if (!editingEncargo && registrarAbono && Number(abonoMonto) > 0) {
        const montoOrig = Number(abonoMonto);
        const montoUsd =
          abonoMoneda === 'USD' ? round2(montoOrig) : round2(montoOrig / tasaNum);
        abonoInicial = {
          fecha: getTodayISO(),
          monto_usd: montoUsd,
          monto_original: round2(montoOrig),
          moneda_original: abonoMoneda,
          tasa_cambio: tasaNum,
          tipo_tasa: tasas.tasa_activa,
          metodo_pago: abonoMetodo,
          referencia: abonoRef.trim(),
          notas: 'Abono inicial al crear encargo',
        };
      }

      await saveEncargo(
        {
          id: editingEncargo?.id,
          cliente_id: finalClienteId,
          fecha_entrega: fechaEntrega,
          hora_entrega: horaEntrega,
          estado,
          detalles: detalles.trim(),
          foto_referencia_url: fotoUrl.trim(),
          total_usd: totales.totalUsd,
          total_original: totales.totalUsd,
          moneda_original: 'USD',
          tasa_cambio: tasaNum,
          tipo_tasa: tasas.tasa_activa,
          costo_estimado_usd: totales.costoUsd,
        },
        validItems,
        abonoInicial
      );

      onClose();
    } catch (err) {
      console.error(err);
      showToast('Error al guardar el encargo.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingEncargo ? `Editar Encargo #${editingEncargo.numero_encargo}` : 'Nuevo Encargo 🎂'}
      subtitle="Anota cliente, fecha de entrega, tortas, foto de referencia y abono inicial"
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 1. Cliente */}
        <div className="p-4 rounded-2xl bg-[#FFF8FA] border border-pink-100 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold uppercase tracking-wide text-[#C2185B]">
              1. Cliente
            </label>
            <button
              type="button"
              data-tour="order-toggle-nuevo-cliente"
              onClick={() => setCreatingClient((v) => !v)}
              className="text-xs font-bold text-[#D81B60] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {creatingClient ? 'Elegir cliente existente' : '+ Crear cliente rápido'}
            </button>
          </div>

          {creatingClient ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                data-tour="order-cliente-nombre"
                placeholder="Nombre completo del cliente *"
                value={nuevoNombre}
                onChange={(e) => setNuevoNombre(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 bg-white text-sm"
                required={creatingClient}
              />
              <input
                type="tel"
                data-tour="order-cliente-tel"
                placeholder="WhatsApp / Teléfono (ej. 04121234567)"
                value={nuevoTelefono}
                onChange={(e) => setNuevoTelefono(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 bg-white text-sm"
              />
            </div>
          ) : (
            <select
              value={clienteId}
              onChange={(e) => setClienteId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 bg-white text-sm font-semibold"
              required
            >
              <option value="">Selecciona un cliente...</option>
              {clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre} {c.telefono ? `(${c.telefono})` : ''}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* 2. Fecha, hora, estado y tasa */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Fecha entrega *</label>
            <input
              type="date"
              value={fechaEntrega}
              onChange={(e) => setFechaEntrega(e.target.value)}
              required
              className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Hora</label>
            <input
              type="time"
              value={horaEntrega}
              onChange={(e) => setHoraEntrega(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Estado</label>
            <select
              value={estado}
              onChange={(e) => setEstado(e.target.value as EstadoEncargo)}
              className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-semibold bg-white"
            >
              {ESTADOS_ENCARGO.map((es) => (
                <option key={es.value} value={es.value}>
                  {es.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#374151] mb-1">Tasa del día (Bs.)</label>
            <input
              type="number"
              step="0.01"
              value={tasaUsada}
              onChange={(e) => setTasaUsada(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-pink-200 text-sm font-bold"
            />
          </div>
        </div>

        {/* 3. Productos / Tortas */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold uppercase tracking-wide text-[#C2185B]">
              2. Tortas / Postres del pedido
            </label>
            <button
              type="button"
              onClick={addItemRow}
              className="btn-pastel px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Agregar otro producto
            </button>
          </div>

          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-2xl border border-pink-200 bg-white space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                      Elegir de Recetas (opcional)
                    </label>
                    <select
                      value={item.receta_id || ''}
                      onChange={(e) => handleSelectReceta(idx, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs font-semibold bg-[#FFF8FA]"
                    >
                      <option value="">-- Producto personalizado --</option>
                      {recetas.map((r) => (
                        <option key={r.id} value={r.id}>
                          🎂 {r.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-7">
                    <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                      Nombre del producto *
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Torta con Quesito 1 kg"
                      value={item.nombre_producto}
                      onChange={(e) => updateItem(idx, { nombre_producto: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-pink-200 text-xs font-semibold"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-[#6B7280] mb-1">Cant.</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={item.cantidad}
                      onChange={(e) =>
                        updateItem(idx, { cantidad: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-bold"
                    />
                  </div>

                  {item.receta_id && (
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                        Escala receta
                      </label>
                      <select
                        value={item.escala}
                        onChange={(e) => handleScaleChange(idx, Number(e.target.value))}
                        className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-bold bg-pink-50 text-[#C2185B]"
                      >
                        <option value={0.5}>0.5x (Media)</option>
                        <option value={1}>1x (Normal)</option>
                        <option value={1.5}>1.5x</option>
                        <option value={2}>2x (Doble)</option>
                      </select>
                    </div>
                  )}

                  <div className={item.receta_id ? 'sm:col-span-3' : 'sm:col-span-5'}>
                    <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                      Precio Unit. ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.precio_unitario_usd}
                      onChange={(e) =>
                        updateItem(idx, { precio_unitario_usd: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-bold text-[#374151]"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                      Costo est. ($)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={item.costo_unitario_usd}
                      onChange={(e) =>
                        updateItem(idx, { costo_unitario_usd: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2.5 py-2 rounded-xl border border-gray-200 text-xs text-[#6B7280]"
                    />
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeItemRow(idx)}
                        className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                        title="Quitar producto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Detalles y Foto de Referencia */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
          <div className="sm:col-span-7">
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Detalles / Notas (sabor, relleno, dedicatoria, decoración)
            </label>
            <textarea
              rows={4}
              data-tour="order-detalles"
              value={detalles}
              onChange={(e) => setDetalles(e.target.value)}
              placeholder='Ej: Torta con quesito, relleno de arequipe, dedicatoria "Feliz Cumpleaños", tonos rosa pastel y perlas...'
              className="w-full px-3.5 py-2.5 rounded-2xl border border-pink-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#F48FB1]"
            />
          </div>

          <div className="sm:col-span-5">
            <label className="block text-xs font-bold text-[#374151] mb-1">
              Foto de referencia de la torta (opcional)
            </label>
            <div className="p-3 rounded-2xl border border-dashed border-[#F48FB1] bg-[#FFF8FA] space-y-2.5">
              {fotoUrl ? (
                <div className="relative">
                  <img
                    src={fotoUrl}
                    alt="Referencia torta"
                    className="w-full h-32 object-cover rounded-xl border border-pink-200"
                  />
                  <button
                    type="button"
                    onClick={() => setFotoUrl('')}
                    className="absolute top-1.5 right-1.5 p-1 rounded-full bg-white/90 text-rose-600 shadow cursor-pointer"
                    title="Quitar foto"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center py-4 text-center cursor-pointer hover:bg-pink-50/70 rounded-xl transition">
                  {uploadingFoto ? (
                    <span className="text-xs font-bold text-[#D81B60]">Subiendo foto...</span>
                  ) : (
                    <>
                      <div className="w-9 h-9 rounded-full bg-pink-100 text-[#D81B60] flex items-center justify-center mb-1.5">
                        <Camera className="w-4 h-4" />
                      </div>
                      <span className="text-xs font-bold text-[#C2185B] inline-flex items-center gap-1">
                        <Upload className="w-3.5 h-3.5" /> Subir foto desde galería
                      </span>
                      <span className="text-[11px] text-[#6B7280] mt-0.5">JPG o PNG (máx 6 MB)</span>
                    </>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}

              <div className="flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                <input
                  type="url"
                  placeholder="O pega un enlace de imagen..."
                  value={fotoUrl.startsWith('data:') ? '' : fotoUrl}
                  onChange={(e) => setFotoUrl(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* 5. Abono inicial opcional (solo en nuevo encargo) */}
        {!editingEncargo && (
          <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-3">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={registrarAbono}
                onChange={(e) => setRegistrarAbono(e.target.checked)}
                className="w-4 h-4 accent-[#D81B60] rounded"
              />
              <span className="text-sm font-bold text-emerald-900">
                ¿El cliente dejó un abono o pago inicial hoy?
              </span>
            </label>

            {registrarAbono && (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                    Moneda
                  </label>
                  <select
                    value={abonoMoneda}
                    onChange={(e) => setAbonoMoneda(e.target.value as Moneda)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                  >
                    <option value="USD">Dólares ($)</option>
                    <option value="BS">Bolívares (Bs.)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                    Monto recibido
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={abonoMoneda === 'USD' ? 'Ej: 10' : 'Ej: 650'}
                    value={abonoMonto}
                    onChange={(e) => setAbonoMonto(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                    Método
                  </label>
                  <select
                    value={abonoMetodo}
                    onChange={(e) => setAbonoMetodo(e.target.value as MetodoPago)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs font-bold"
                  >
                    {METODOS_PAGO.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-emerald-900 mb-1">
                    Referencia (opc.)
                  </label>
                  <input
                    type="text"
                    placeholder="Últimos dígitos"
                    value={abonoRef}
                    onChange={(e) => setAbonoRef(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white text-xs"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Resumen Financiero del Pedido */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-[#FFF0F5] to-[#FFF8FA] border border-[#F8BBD0] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs text-[#6B7280]">
              Costo estimado: <strong>{formatUSD(totales.costoUsd)}</strong> · Ganancia estimada:{' '}
              <strong className="text-emerald-700">{formatUSD(totales.gananciaUsd)}</strong>
            </p>
            <p className="text-xs text-[#6B7280]">
              Equivalente hoy: <strong>{formatBs(totales.totalBs)}</strong>
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase font-bold text-[#C2185B]">Total Encargo</p>
            <p className="text-2xl font-extrabold text-[#374151]">
              {formatUSD(totales.totalUsd)}
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl text-sm font-semibold text-[#6B7280] hover:bg-gray-100 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            data-tour="order-guardar"
            disabled={saving}
            className="btn-cherry px-6 py-2.5 rounded-2xl text-sm font-bold cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Guardando...' : editingEncargo ? 'Guardar cambios' : 'Guardar Encargo'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
