import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Encargo, MetodoPago, METODOS_PAGO, Moneda } from '../types';
import { calcularResumenEncargo } from '../utils/calculations';
import {
  formatBs,
  formatFechaCorta,
  formatNumber,
  formatUSD,
  getTasaActivaValor,
  getTodayISO,
  round2,
} from '../utils/format';
import { Modal } from './Modal';

interface OrderPaymentsModalProps {
  open: boolean;
  onClose: () => void;
  encargo: Encargo | null;
  clienteNombre?: string;
}

export const OrderPaymentsModal: React.FC<OrderPaymentsModalProps> = ({
  open,
  onClose,
  encargo,
  clienteNombre,
}) => {
  const { tasas, addPagoEncargo, deletePagoEncargo, showToast } = useApp();
  const tasaActiva = getTasaActivaValor(tasas);

  const [fecha, setFecha] = useState(getTodayISO());
  const [moneda, setMoneda] = useState<Moneda>('BS');
  const [monto, setMonto] = useState('');
  const [tasa, setTasa] = useState(String(tasaActiva));
  const [metodo, setMetodo] = useState<MetodoPago>('Pago Móvil');
  const [referencia, setReferencia] = useState('');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setFecha(getTodayISO());
      setTasa(String(tasaActiva));
      setMonto('');
      setReferencia('');
      setNotas('');
    }
  }, [open, tasaActiva]);

  if (!encargo) return null;

  const resumen = calcularResumenEncargo(encargo);
  const tasaNum = Number(tasa) > 0 ? Number(tasa) : tasaActiva;
  const montoNum = Number(monto) || 0;
  const equivalenteUsd = moneda === 'USD' ? round2(montoNum) : round2(montoNum / tasaNum);
  const equivalenteBs = moneda === 'BS' ? round2(montoNum) : round2(montoNum * tasaNum);

  const llenarSaldoRestante = () => {
    if (resumen.saldoPendienteUsd <= 0) return;
    if (moneda === 'USD') {
      setMonto(String(resumen.saldoPendienteUsd));
    } else {
      setMonto(String(round2(resumen.saldoPendienteUsd * tasaNum)));
    }
  };

  const handleAddPago = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(montoNum > 0)) {
      showToast('Ingresa un monto mayor a cero.', 'error');
      return;
    }
    setSaving(true);
    try {
      await addPagoEncargo(encargo.id, {
        fecha,
        monto_usd: equivalenteUsd,
        monto_original: round2(montoNum),
        moneda_original: moneda,
        tasa_cambio: tasaNum,
        tipo_tasa: tasas.tasa_activa,
        metodo_pago: metodo,
        referencia: referencia.trim(),
        notas: notas.trim(),
      });
      setMonto('');
      setReferencia('');
      setNotas('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Abonos y Pagos · Encargo #${encargo.numero_encargo}`}
      subtitle={clienteNombre ? `Cliente: ${clienteNombre}` : undefined}
      maxWidth="lg"
    >
      <div className="space-y-5">
        {/* Resumen de pago */}
        <div className="p-4 rounded-2xl bg-[#FFF8FA] border border-[#F8BBD0] space-y-2.5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[11px] font-bold text-[#6B7280]">Total</p>
              <p className="text-base font-extrabold text-[#374151]">
                {formatUSD(resumen.totalUsd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-emerald-700">Pagado</p>
              <p className="text-base font-extrabold text-emerald-700">
                {formatUSD(resumen.totalPagadoUsd)}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold text-[#C2185B]">Pendiente</p>
              <p className="text-base font-extrabold text-[#C2185B]">
                {formatUSD(resumen.saldoPendienteUsd)}
              </p>
            </div>
          </div>

          <div className="w-full h-2.5 rounded-full bg-pink-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                resumen.estaPagado ? 'bg-emerald-500' : 'bg-[#D81B60]'
              }`}
              style={{ width: `${resumen.porcentajePagado}%` }}
            />
          </div>

          {resumen.estaPagado ? (
            <p className="text-xs font-bold text-emerald-700 text-center inline-flex items-center justify-center gap-1 w-full">
              <CheckCircle2 className="w-4 h-4" /> ¡Encargo pagado al 100%!
            </p>
          ) : (
            <p className="text-xs text-[#6B7280] text-center">
              Restante aprox. a tasa de hoy: <strong>{formatBs(resumen.saldoPendienteUsd * tasaNum)}</strong>
            </p>
          )}
        </div>

        {/* Formulario agregar pago */}
        <form onSubmit={handleAddPago} className="p-4 rounded-2xl border border-pink-200 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#374151] inline-flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-[#D81B60]" /> Registrar nuevo abono / pago
            </h3>
            {!resumen.estaPagado && (
              <button
                type="button"
                onClick={llenarSaldoRestante}
                className="text-xs font-bold px-2.5 py-1 rounded-full bg-pink-50 text-[#C2185B] hover:bg-pink-100 cursor-pointer"
              >
                Completar saldo restante
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] mb-1">Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
                className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] mb-1">Moneda</label>
              <select
                value={moneda}
                onChange={(e) => {
                  const next = e.target.value as Moneda;
                  setMoneda(next);
                  if (next === 'USD' && metodo === 'Efectivo Bs') setMetodo('Efectivo $');
                  if (next === 'BS' && metodo === 'Efectivo $') setMetodo('Pago Móvil');
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-bold bg-[#FFF8FA]"
              >
                <option value="BS">Bolívares (Bs.)</option>
                <option value="USD">Dólares ($)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                Monto ({moneda === 'USD' ? '$' : 'Bs.'})
              </label>
              <input
                type="number"
                data-tour="pago-monto"
                step="0.01"
                min="0.01"
                placeholder={moneda === 'USD' ? '15.00' : '950.00'}
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                required
                className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-bold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                Tasa usada (Bs.)
              </label>
              <input
                type="number"
                data-tour="pago-monto"
                step="0.01"
                min="0.01"
                value={tasa}
                onChange={(e) => setTasa(e.target.value)}
                required
                className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                Método de pago
              </label>
              <select
                value={metodo}
                onChange={(e) => setMetodo(e.target.value as MetodoPago)}
                className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs font-semibold bg-white"
              >
                {METODOS_PAGO.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] mb-1">
                Nro. Referencia (opc.)
              </label>
              <input
                type="text"
                placeholder="Ej: 482910"
                value={referencia}
                onChange={(e) => setReferencia(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6B7280] mb-1">Nota</label>
              <input
                type="text"
                placeholder="Ej: Abono 50%"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-pink-200 text-xs"
              />
            </div>
          </div>

          {montoNum > 0 && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
              <span>Se registrará en el historial con tasa {formatNumber(tasaNum)}:</span>
              <strong>
                {formatUSD(equivalenteUsd)} · {formatBs(equivalenteBs)}
              </strong>
            </div>
          )}

          <button
            type="submit"
            data-tour="pago-guardar"
            disabled={saving}
            className="w-full btn-cherry py-2.5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Guardando...' : 'Registrar pago'}
          </button>
        </form>

        {/* Historial de pagos registrados */}
        <div>
          <h4 className="text-xs font-extrabold uppercase tracking-wide text-[#6B7280] mb-2">
            Pagos registrados ({encargo.pagos.length})
          </h4>
          {encargo.pagos.length === 0 ? (
            <p className="text-xs text-[#6B7280] text-center py-4 bg-[#FFF8FA] rounded-2xl border border-pink-100">
              Aún no hay abonos registrados en este encargo.
            </p>
          ) : (
            <div className="space-y-2">
              {encargo.pagos.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-2xl bg-[#FFF8FA] border border-pink-100 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm text-emerald-700">
                        {formatUSD(p.monto_usd)}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white border border-pink-200 text-[#374151]">
                        {p.metodo_pago}
                      </span>
                      <span className="text-[11px] text-[#6B7280]">
                        {formatFechaCorta(p.fecha)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7280] mt-0.5">
                      Pagado en {p.moneda_original === 'BS' ? formatBs(p.monto_original) : formatUSD(p.monto_original)}{' '}
                      · Tasa guardada: Bs. {formatNumber(p.tasa_cambio)}
                      {p.referencia ? ` · Ref: ${p.referencia}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deletePagoEncargo(encargo.id, p.id)}
                    className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 cursor-pointer"
                    title="Eliminar pago"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
