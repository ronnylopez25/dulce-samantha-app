import React, { useState } from 'react';
import { Cake } from 'lucide-react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-10 h-10',
  md: 'w-12 h-12',
  lg: 'w-20 h-20',
  xl: 'w-28 h-28',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', className = '' }) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-gradient-to-br from-[#F8BBD0] via-[#F48FB1] to-[#D81B60] flex items-center justify-center text-white shadow-md ring-2 ring-white ${className}`}
        title="Dulce Samantha"
      >
        <Cake className={size === 'xl' ? 'w-12 h-12' : size === 'lg' ? 'w-9 h-9' : 'w-5 h-5'} />
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_MAP[size]} rounded-full overflow-hidden bg-white shadow-md ring-2 ring-[#F8BBD0] flex items-center justify-center shrink-0 ${className}`}
    >
      <img
        src="/logo.png"
        alt="Logo Dulce Samantha"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};
