import React, { useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Calendar, CheckCircle2, Clock, Download, MessageCircle, Share2, Sparkles } from 'lucide-react';
import { Cliente, Encargo } from '../types';
import { calcularResumenEncargo } from '../utils/calculations';
import {
  formatBs,
  formatFechaLarga,
  formatHora12h,
  formatNumber,
  formatUSD,
  NEGOCIO_NOMBRE,
  NEGOCIO_TELEFONO_LOCAL,
} from '../utils/format';
import { generarEnlaceWhatsApp, mensajeResumenEncargo } from '../utils/whatsapp';
import { Modal } from './Modal';
import { BrandLogo } from './BrandLogo';

interface ReceiptImageModalProps {
  open: boolean;
  onClose: () => void;
  encargo: Encargo | null;
  cliente?: Cliente;
  tasaActual: number;
}

export const ReceiptImageModal: React.FC<ReceiptImageModalProps> = ({
  open,
  onClose,
  encargo,
  cliente,
  tasaActual,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [generating, setGenerating] = useState(false);

  if (!encargo) return null;
  const resumen = calcularResumenEncargo(encargo);
  const tasa = tasaActual > 0 ? tasaActual : encargo.tasa_cambio || 1;

  const generatePngDataUrl = async () => {
    if (!cardRef.current) return null;
    return toPng(cardRef.current, {
      cacheBust: true,
      pixelRatio: 2.5,
      backgroundColor: '#FFF8FA',
    });
  };

  const handleDownload = async () => {
    setGenerating(true);
    try {
      const dataUrl = await generatePngDataUrl();
      if (!dataUrl) return;
      const link = document.createElement('a');
      link.download = `Comprobante-Dulce-Samantha-${encargo.numero_encargo}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setGenerating(false);
    }
  };

  const handleShareNative = async () => {
    setGenerating(true);
    try {
      const dataUrl = await generatePngDataUrl();
      if (!dataUrl) return;
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File(
        [blob],
        `Comprobante-Dulce-Samantha-${encargo.numero_encargo}.png`,
        { type: 'image/png' }
      );
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `Comprobante ${NEGOCIO_NOMBRE} #${encargo.numero_encargo}`,
          text: `Comprobante de tu encargo en ${NEGOCIO_NOMBRE} 🎂`,
        });
      } else {
        await handleDownload();
      }
    } catch {
      // Usuario canceló compartir
    } finally {
      setGenerating(false);
    }
  };

  const whatsappUrl = generarEnlaceWhatsApp(
    cliente?.telefono || '',
    mensajeResumenEncargo(encargo, cliente, tasa)
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Comprobante Visual para el Cliente"
      subtitle="Descarga esta tarjetica como imagen lista para enviar por WhatsApp"
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Tarjeta visual que se convierte a imagen PNG */}
        <div
          ref={cardRef}
          className="rounded-3xl overflow-hidden border-2 border-[#F8BBD0] bg-gradient-to-b from-[#FFF8FA] via-white to-[#FFF0F5] p-5 shadow-md"
        >
          {/* Header elegante */}
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-dashed border-[#F48FB1]">
            <div className="flex items-center gap-3">
              <BrandLogo size="md" />
              <div>
                <h3 className="font-display text-xl font-bold text-[#374151] leading-tight">
                  {NEGOCIO_NOMBRE}
                </h3>
                <p className="text-xs font-semibold text-[#C2185B]">
                  Repostería por Encargo · {NEGOCIO_TELEFONO_LOCAL}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-block px-2.5 py-1 rounded-full bg-[#FCE4EC] text-[#C2185B] text-xs font-extrabold">
                ENCARGO #{encargo.numero_encargo}
              </span>
            </div>
          </div>

          {/* Datos del cliente y entrega */}
          <div className="py-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-b border-pink-100 text-xs">
            <div>
              <p className="text-[#6B7280] font-medium">Cliente</p>
              <p className="font-bold text-sm text-[#374151] mt-0.5">
                {cliente?.nombre || 'Cliente'}
              </p>
              {cliente?.telefono && <p className="text-[#6B7280]">{cliente.telefono}</p>}
            </div>
            <div className="sm:text-right">
              <p className="text-[#6B7280] font-medium">Entrega programada</p>
              <p className="font-bold text-[#374151] mt-0.5 inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#D81B60]" />
                {formatFechaLarga(encargo.fecha_entrega)}
              </p>
              <p className="font-semibold text-[#C2185B] inline-flex items-center gap-1 sm:justify-end w-full">
                <Clock className="w-3.5 h-3.5" />
                {formatHora12h(encargo.hora_entrega)}
              </p>
            </div>
          </div>

          {/* Productos */}
          <div className="py-3.5 border-b border-pink-100">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#C2185B] mb-2">
              Detalle del Pedido
            </p>
            <div className="space-y-1.5">
              {encargo.items.map((item, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-[#374151]">
                      {item.cantidad}x {item.nombre_producto}
                    </span>
                    {item.escala && item.escala !== 1 && (
                      <span className="ml-1 text-[11px] text-[#C2185B] font-semibold">
                        (Escala {item.escala}x)
                      </span>
                    )}
                    {item.notas_item && (
                      <p className="text-[11px] text-[#6B7280]">{item.notas_item}</p>
                    )}
                  </div>
                  <span className="font-bold text-[#374151] shrink-0">
                    {formatUSD(item.precio_unitario_usd * item.cantidad)}
                  </span>
                </div>
              ))}
            </div>

            {encargo.detalles && (
              <div className="mt-3 p-2.5 rounded-xl bg-white/80 border border-pink-100 text-xs text-[#374151]">
                <span className="font-bold text-[#C2185B]">Notas / Decoración: </span>
                {encargo.detalles}
              </div>
            )}
          </div>

          {/* Totales */}
          <div className="pt-3.5 space-y-1.5 text-sm">
            <div className="flex justify-between text-[#374151]">
              <span>Total del encargo</span>
              <span className="font-extrabold">{formatUSD(resumen.totalUsd)}</span>
            </div>
            <div className="flex justify-between text-emerald-700 text-xs font-semibold">
              <span>Total abonado</span>
              <span>{formatUSD(resumen.totalPagadoUsd)}</span>
            </div>

            {resumen.estaPagado ? (
              <div className="mt-2.5 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center gap-2 text-emerald-800 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ¡PAGADO COMPLETAMENTE! Gracias por tu preferencia 💗
              </div>
            ) : (
              <div className="mt-2.5 p-3 rounded-2xl bg-[#FCE4EC]/70 border border-[#F48FB1] flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-[#AD1457]">Saldo pendiente</p>
                  <p className="text-[11px] text-[#6B7280]">
                    Aprox. {formatBs(resumen.saldoPendienteUsd * tasa)} (Tasa {formatNumber(tasa)})
                  </p>
                </div>
                <span className="text-lg font-extrabold text-[#C2185B]">
                  {formatUSD(resumen.saldoPendienteUsd)}
                </span>
              </div>
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-dashed border-pink-200 flex items-center justify-center gap-1.5 text-[11px] text-[#6B7280]">
            <Sparkles className="w-3.5 h-3.5 text-[#D81B60]" />
            <span>Hecho con amor por {NEGOCIO_NOMBRE} · WhatsApp {NEGOCIO_TELEFONO_LOCAL}</span>
          </div>
        </div>

        {/* Botones de acción */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={generating}
            className="btn-cherry py-3 px-4 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4" />
            {generating ? 'Generando...' : 'Descargar Imagen (PNG)'}
          </button>

          <button
            type="button"
            onClick={handleShareNative}
            disabled={generating}
            className="btn-pastel py-3 px-4 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Share2 className="w-4 h-4" />
            Compartir imagen
          </button>
        </div>

        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-2.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
        >
          <MessageCircle className="w-4 h-4" />
          También enviar texto por WhatsApp
        </a>
      </div>
    </Modal>
  );
};
