import React, { useState } from 'react';
import { Check, DollarSign, Edit3, Euro, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TipoTasa } from '../types';
import { formatNumber, getTasaActivaValor, getTipoTasaLabel } from '../utils/format';
import { Modal } from './Modal';

export const RatesWidget: React.FC = () => {
  const { tasas, loadingTasas, refreshTasasFromAPI, updateTasas, showToast } = useApp();
  const [open, setOpen] = useState(false);

  const [bcvUsd, setBcvUsd] = useState(String(tasas.tasa_bcv_usd));
  const [bcvEur, setBcvEur] = useState(String(tasas.tasa_bcv_eur));
  const [refRate, setRefRate] = useState(String(tasas.tasa_referencia));
  const [activa, setActiva] = useState<TipoTasa>(tasas.tasa_activa);
  const [saving, setSaving] = useState(false);

  const openModal = () => {
    setBcvUsd(String(tasas.tasa_bcv_usd));
    setBcvEur(String(tasas.tasa_bcv_eur));
    setRefRate(String(tasas.tasa_referencia));
    setActiva(tasas.tasa_activa);
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const u = Number(bcvUsd);
    const eu = Number(bcvEur);
    const r = Number(refRate);
    if (!(u > 0)) {
      showToast('Ingresa un valor válido para Dólar BCV.', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateTasas({
        tasa_bcv_usd: u,
        tasa_bcv_eur: eu > 0 ? eu : u,
        tasa_referencia: r > 0 ? r : u,
        tasa_activa: activa,
        fuente: 'Manual',
      });
      showToast('Tasas del día guardadas ✨');
      setOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const tasaActual = getTasaActivaValor(tasas);

  return (
    <>
      <div
        id="tour-tasas"
        data-tour="rates-widget"
        className="flex flex-wrap items-center gap-1.5 sm:gap-2 bg-[#FFF8FA] border border-[#F8BBD0] rounded-2xl px-2.5 py-1.5"
      >
        {/* Botón principal de tasa activa (1 clic para editar) */}
        <button
          type="button"
          onClick={openModal}
          className="flex items-center gap-2 text-left hover:bg-pink-50 px-2 py-1 rounded-xl transition cursor-pointer"
          title="Clic para editar tasas o elegir cuál usar por defecto"
        >
          <div className="flex items-center gap-1 text-xs font-bold text-[#C2185B]">
            <DollarSign className="w-3.5 h-3.5" />
            <span>{getTipoTasaLabel(tasas.tasa_activa)}:</span>
          </div>
          <span className="text-sm font-extrabold text-[#374151]">
            Bs. {formatNumber(tasaActual, 2)}
          </span>
          <Edit3 className="w-3.5 h-3.5 text-[#D81B60]" />
        </button>

        {/* Pills informativos en pantallas medianas/grandes */}
        <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-[#6B7280] border-l border-pink-200 pl-2">
          <button
            type="button"
            onClick={() => updateTasas({ tasa_activa: 'bcv_usd' })}
            className={`px-2 py-0.5 rounded-full transition cursor-pointer ${
              tasas.tasa_activa === 'bcv_usd'
                ? 'bg-[#D81B60] text-white font-semibold'
                : 'bg-white border border-pink-100 hover:bg-pink-50'
            }`}
          >
            BCV $: {formatNumber(tasas.tasa_bcv_usd, 2)}
          </button>
          <button
            type="button"
            onClick={() => updateTasas({ tasa_activa: 'bcv_eur' })}
            className={`px-2 py-0.5 rounded-full transition cursor-pointer ${
              tasas.tasa_activa === 'bcv_eur'
                ? 'bg-[#D81B60] text-white font-semibold'
                : 'bg-white border border-pink-100 hover:bg-pink-50'
            }`}
          >
            BCV €: {formatNumber(tasas.tasa_bcv_eur, 2)}
          </button>
          <button
            type="button"
            onClick={() => updateTasas({ tasa_activa: 'referencia' })}
            className={`px-2 py-0.5 rounded-full transition cursor-pointer ${
              tasas.tasa_activa === 'referencia'
                ? 'bg-[#D81B60] text-white font-semibold'
                : 'bg-white border border-pink-100 hover:bg-pink-50'
            }`}
          >
            Ref: {formatNumber(tasas.tasa_referencia, 2)}
          </button>
        </div>

        {/* Botón Actualizar tasas hoy */}
        <button
          type="button"
          data-tour="btn-update-rates"
          onClick={refreshTasasFromAPI}
          disabled={loadingTasas}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold bg-white border border-pink-200 text-[#C2185B] hover:bg-pink-50 transition cursor-pointer disabled:opacity-60"
          title="Consultar tasas oficiales de Venezuela (BCV Dólar y Euro)"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingTasas ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">
            {loadingTasas ? 'Actualizando...' : 'Actualizar tasas hoy'}
          </span>
        </button>
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Tasas de Cambio del Día"
        subtitle="Edita cualquier tasa o elige cuál usar por defecto en tus pedidos y gastos"
        maxWidth="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#FFF8FA] border border-pink-100">
            <div className="text-xs text-[#6B7280]">
              <p className="font-semibold text-[#374151]">Consulta automática (Venezuela)</p>
              <p>
                Última fuente: <span className="font-medium">{tasas.fuente || 'Manual'}</span>
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await refreshTasasFromAPI();
                setOpen(false);
              }}
              disabled={loadingTasas}
              className="btn-pastel px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingTasas ? 'animate-spin' : ''}`} />
              Actualizar hoy
            </button>
          </div>

          <div className="space-y-3">
            {/* BCV USD */}
            <div
              className={`p-3.5 rounded-2xl border transition ${
                activa === 'bcv_usd'
                  ? 'border-[#D81B60] bg-pink-50/40'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-sm font-bold text-[#374151]">
                  <DollarSign className="w-4 h-4 text-[#D81B60]" /> Dólar BCV (Bs. por 1 USD)
                </label>
                <button
                  type="button"
                  onClick={() => setActiva('bcv_usd')}
                  className={`text-xs px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                    activa === 'bcv_usd'
                      ? 'bg-[#D81B60] text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-pink-100'
                  }`}
                >
                  {activa === 'bcv_usd' ? '✓ Por defecto' : 'Usar por defecto'}
                </button>
              </div>
              <input
                type="number"
                step="0.0001"
                value={bcvUsd}
                onChange={(e) => setBcvUsd(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 focus:outline-none focus:ring-2 focus:ring-[#F48FB1] text-base font-bold"
                required
              />
            </div>

            {/* BCV EUR */}
            <div
              className={`p-3.5 rounded-2xl border transition ${
                activa === 'bcv_eur'
                  ? 'border-[#D81B60] bg-pink-50/40'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-sm font-bold text-[#374151]">
                  <Euro className="w-4 h-4 text-[#D81B60]" /> Euro BCV (Bs. por 1 EUR)
                </label>
                <button
                  type="button"
                  onClick={() => setActiva('bcv_eur')}
                  className={`text-xs px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                    activa === 'bcv_eur'
                      ? 'bg-[#D81B60] text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-pink-100'
                  }`}
                >
                  {activa === 'bcv_eur' ? '✓ Por defecto' : 'Usar por defecto'}
                </button>
              </div>
              <input
                type="number"
                step="0.0001"
                value={bcvEur}
                onChange={(e) => setBcvEur(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 focus:outline-none focus:ring-2 focus:ring-[#F48FB1] text-base font-bold"
              />
            </div>

            {/* Referencia */}
            <div
              className={`p-3.5 rounded-2xl border transition ${
                activa === 'referencia'
                  ? 'border-[#D81B60] bg-pink-50/40'
                  : 'border-gray-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <label className="flex items-center gap-1.5 text-sm font-bold text-[#374151]">
                  <SlidersHorizontal className="w-4 h-4 text-[#D81B60]" /> Tasa Personalizada / Referencia
                </label>
                <button
                  type="button"
                  onClick={() => setActiva('referencia')}
                  className={`text-xs px-2.5 py-1 rounded-full font-semibold cursor-pointer ${
                    activa === 'referencia'
                      ? 'bg-[#D81B60] text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-pink-100'
                  }`}
                >
                  {activa === 'referencia' ? '✓ Por defecto' : 'Usar por defecto'}
                </button>
              </div>
              <input
                type="number"
                step="0.0001"
                value={refRate}
                onChange={(e) => setRefRate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-pink-200 focus:outline-none focus:ring-2 focus:ring-[#F48FB1] text-base font-bold"
              />
            </div>
          </div>

          <p className="text-xs text-[#6B7280] bg-amber-50 border border-amber-200 rounded-xl p-3">
            <strong>Regla contable protegida:</strong> Cambiar la tasa hoy <strong>nunca modifica</strong> los
            pedidos, pagos ni gastos registrados en días anteriores.
          </p>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-[#6B7280] hover:bg-gray-100 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-cherry px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              {saving ? 'Guardando...' : 'Guardar tasas'}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
};
