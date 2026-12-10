import React from 'react';
import { motion } from 'framer-motion';

type IllustrationType = 'cake' | 'recipe' | 'expense' | 'client' | 'shopping' | 'report';

interface EmptyStateProps {
  type?: IllustrationType;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

const IllustrationSVG: React.FC<{ type: IllustrationType }> = ({ type }) => {
  if (type === 'shopping') {
    return (
      <svg viewBox="0 0 140 120" className="w-28 h-24 mx-auto" fill="none">
        <circle cx="70" cy="60" r="50" fill="#FCE4EC" />
        <rect x="38" y="42" width="64" height="48" rx="12" fill="#FFFFFF" stroke="#F48FB1" strokeWidth="3" />
        <path d="M52 42V34C52 25 88 25 88 34V42" stroke="#D81B60" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="56" cy="62" r="5" fill="#F48FB1" />
        <path d="M68 62H88" stroke="#D81B60" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="56" cy="76" r="5" fill="#10B981" />
        <path d="M68 76H84" stroke="#6B7280" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'recipe') {
    return (
      <svg viewBox="0 0 140 120" className="w-28 h-24 mx-auto" fill="none">
        <circle cx="70" cy="60" r="50" fill="#FFF0F5" />
        <rect x="40" y="28" width="60" height="68" rx="10" fill="#FFFFFF" stroke="#F48FB1" strokeWidth="3" />
        <path d="M52 46H88M52 58H80M52 70H74" stroke="#F48FB1" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="88" cy="78" r="14" fill="#D81B60" />
        <path d="M83 78H93M88 73V83" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (type === 'expense') {
    return (
      <svg viewBox="0 0 140 120" className="w-28 h-24 mx-auto" fill="none">
        <circle cx="70" cy="60" r="50" fill="#FEF3C7" />
        <rect x="34" y="40" width="72" height="46" rx="12" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="3" />
        <circle cx="70" cy="63" r="12" fill="#FCE4EC" stroke="#D81B60" strokeWidth="2.5" />
        <text x="70" y="68" textAnchor="middle" fill="#D81B60" fontSize="14" fontWeight="bold">$</text>
      </svg>
    );
  }
  if (type === 'client') {
    return (
      <svg viewBox="0 0 140 120" className="w-28 h-24 mx-auto" fill="none">
        <circle cx="70" cy="60" r="50" fill="#FCE4EC" />
        <circle cx="70" cy="48" r="16" fill="#FFFFFF" stroke="#D81B60" strokeWidth="3" />
        <path d="M44 90C44 74 96 74 96 90" fill="#FFFFFF" stroke="#F48FB1" strokeWidth="3" strokeLinecap="round" />
        <path d="M92 34C96 30 102 34 98 40L92 46L86 40C82 34 88 30 92 34Z" fill="#D81B60" />
      </svg>
    );
  }
  // Default: cake
  return (
    <svg viewBox="0 0 140 120" className="w-28 h-24 mx-auto" fill="none">
      <circle cx="70" cy="60" r="50" fill="#FCE4EC" />
      <rect x="36" y="58" width="68" height="34" rx="10" fill="#FFFFFF" stroke="#F48FB1" strokeWidth="3" />
      <path
        d="M36 66C44 74 52 74 60 66C68 74 76 74 84 66C92 74 100 72 104 66V58C104 52 99 48 94 48H46C41 48 36 52 36 58V66Z"
        fill="#F48FB1"
      />
      <circle cx="70" cy="40" r="8" fill="#D81B60" />
      <path d="M70 32C71 25 76 22 80 22" stroke="#9E1248" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="70" cy="95" rx="44" ry="5" fill="#F8BBD0" />
    </svg>
  );
};

export const EmptyState: React.FC<EmptyStateProps> = ({
  type = 'cake',
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-soft rounded-3xl p-8 text-center max-w-md mx-auto my-4"
    >
      <IllustrationSVG type={type} />
      <h3 className="mt-4 text-lg font-bold text-[#374151]">{title}</h3>
      <p className="mt-1.5 text-sm text-[#6B7280] leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 btn-cherry px-5 py-2.5 rounded-2xl text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
        >
          {actionLabel}
        </button>
      )}
    </motion.div>
  );
};
