import React, { useMemo, useState } from 'react';
import { Check, MessageCircle, RotateCcw, ShoppingBasket } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calcularListaCompras } from '../utils/calculations';
import {
  addDaysISO,
  formatBs,
  formatNumber,
  formatUSD,
  getTasaActivaValor,
  getTodayISO,
  NEGOCIO_TELEFONO_INTL,
} from '../utils/format';
import { generarEnlaceWhatsApp, mensajeListaCompras } from '../utils/whatsapp';
import { EmptyState } from './EmptyState';

export const ShoppingListView: React.FC = () => {
  const { encargos, recetas, ingredientes, tasas } = useApp();
  const today = getTodayISO();

  const [fechaInicio, setFechaInicio] = useState(today);
  const [fechaFin, setFechaFin] = useState(addDaysISO(today, 7));
  const [comprados, setComprados] = useState<Set<string>>(() => {
    try {
      const raw = localStorage.getItem('ds_compras_check');
      return raw ? new Set<string>(JSON.parse(raw)) : new Set<string>();
    } catch {
      return new Set<string>();
    }
  });

  const tasaActual = getTasaActivaValor(tasas);

  const resultado = useMemo(
    () => calcularListaCompras(encargos, recetas, ingredientes, fechaInicio, fechaFin),
    [encargos, recetas, ingredientes, fechaInicio, fechaFin]
  );

  const toggleComprado = (id: string) => {
    setComprados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      localStorage.setItem('ds_compras_check', JSON.stringify(Array.from(next)));
      return next;
    });
  };

  const resetChecklist = () => {
    setComprados(new Set());
    localStorage.removeItem('ds_compras_check');
  };

  const setPreset = (days: number) => {
    setFechaInicio(today);
    setFechaFin(addDaysISO(today, days));
  };

  const whatsappUrl = generarEnlaceWhatsApp(
    NEGOCIO_TELEFONO_INTL,
    mensajeListaCompras(resultado.items, comprados, fechaInicio, fechaFin, tasaActual)
  );

  const faltanPorComprar = resultado.items.filter((i) => !comprados.has(i.ingredienteId)).length;

  return (
    <div className="space-y-4">
      {/* Filtros de fecha */}
      <div className="card-3d rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-pink-100 text-[#D81B60] flex items-center justify-center">
              <ShoppingBasket className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-[#374151]">
                Lista de Compras Automática
              </h2>
              <p className="text-xs text-[#6B7280]">
                Suma automáticamente los ingredientes de las recetas de tus encargos activos
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPreset(3)}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#FFF0F5] text-[#C2185B] hover:bg-pink-100 cursor-pointer"
            >
              3 días
            </button>
            <button
              type="button"
              onClick={() => setPreset(7)}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#FFF0F5] text-[#C2185B] hover:bg-pink-100 cursor-pointer"
            >
              Próximos 7 días
            </button>
            <button
              type="button"
              onClick={() => setPreset(15)}
              className="px-3 py-1.5 rounded-full text-xs font-bold bg-[#FFF0F5] text-[#C2185B] hover:bg-pink-100 cursor-pointer"
            >
              15 días
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-bold text-[#6B7280] mb-1">Desde</label>
            <input
              type="date"
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm font-semibold"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-[#6B7280] mb-1">Hasta</label>
            <input
              type="date"
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-pink-200 text-sm font-semibold"
            />
          </div>

          <div className="p-3 rounded-2xl bg-[#FFF8FA] border border-pink-100">
            <p className="text-[11px] text-[#6B7280]">Presupuesto estimado</p>
            <p className="text-base font-extrabold text-[#C2185B]">
              {formatUSD(resultado.totalEstimadoUsd)}
            </p>
            <p className="text-[11px] text-[#6B7280]">
              {formatBs(resultado.totalEstimadoUsd * tasaActual)}
            </p>
          </div>

          <div className="flex gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex-1 py-3 px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition ${
                resultado.items.length === 0 ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <MessageCircle className="w-4 h-4" />
              Enviar por WhatsApp
            </a>
            {comprados.size > 0 && (
              <button
                type="button"
                onClick={resetChecklist}
                title="Desmarcar todos"
                className="p-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-gray-600 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Lista de ingredientes */}
      {resultado.items.length === 0 ? (
        <EmptyState
          type="shopping"
          title="Sin ingredientes por comprar en estas fechas"
          description="No hay encargos pendientes vinculados a recetas en el rango elegido. Asegúrate de seleccionar tortas de tu catálogo de Recetas al crear un encargo."
        />
      ) : (
        <div className="card-soft rounded-3xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-xs font-bold text-[#6B7280]">
              Calculado con base en{' '}
              <span className="text-[#D81B60]">{resultado.encargosIncluidos.length}</span> encargo(s)
              activo(s) · Te faltan{' '}
              <span className="text-[#374151]">{faltanPorComprar}</span> ingrediente(s) por tachar
            </p>
          </div>

          <div className="divide-y divide-pink-100">
            {resultado.items.map((item) => {
              const checked = comprados.has(item.ingredienteId);
              return (
                <button
                  key={item.ingredienteId}
                  type="button"
                  onClick={() => toggleComprado(item.ingredienteId)}
                  className={`w-full py-3.5 px-2 flex items-center justify-between gap-3 text-left transition rounded-xl hover:bg-[#FFF8FA] cursor-pointer ${
                    checked ? 'opacity-55' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition ${
                        checked
                          ? 'bg-emerald-500 border-emerald-500 text-white'
                          : 'border-[#F48FB1] bg-white'
                      }`}
                    >
                      {checked && <Check className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={`font-bold text-sm truncate ${
                          checked ? 'line-through text-[#6B7280]' : 'text-[#374151]'
                        }`}
                      >
                        {item.nombre}
                      </p>
                      <p className="text-xs text-[#6B7280]">
                        Para {item.usadoEnEncargos} encargo(s) · aprox. {item.presentacionesEstimadas}{' '}
                        empaque(s) de {formatNumber(item.presentacionCantidad)} {item.unidad}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-extrabold text-sm text-[#C2185B]">
                      {formatNumber(item.cantidadTotal)} {item.unidad}
                    </p>
                    <p className="text-xs text-[#6B7280]">~{formatUSD(item.costoEstimadoUsd)}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
