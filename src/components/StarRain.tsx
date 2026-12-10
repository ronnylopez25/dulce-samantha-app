import React, { useMemo } from 'react';
import { motion } from 'framer-motion';

interface StarRainProps {
  active: boolean;
}

const STAR_COLORS = ['#F59E0B', '#F48FB1', '#D81B60', '#FBBF24', '#EC4899', '#FDE047'];
const STAR_GLYPHS = ['★', '✦', '✨', '★', '✧'];

export const StarRain: React.FC<StarRainProps> = ({ active }) => {
  const stars = useMemo(
    () =>
      Array.from({ length: 42 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 2.4 + (idx % 5) * 1.3) % 98}%`,
        delay: (idx % 12) * 0.22,
        duration: 2.6 + (idx % 5) * 0.45,
        size: 14 + (idx % 4) * 6,
        color: STAR_COLORS[idx % STAR_COLORS.length],
        glyph: STAR_GLYPHS[idx % STAR_GLYPHS.length],
        rotateEnd: idx % 2 === 0 ? 360 : -360,
        driftX: (idx % 3 === 0 ? 1 : -1) * (15 + (idx % 4) * 8),
      })),
    []
  );

  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden no-print"
      aria-hidden="true"
    >
      {stars.map((s) => (
        <motion.span
          key={s.id}
          initial={{ y: -40, x: 0, opacity: 0, rotate: 0, scale: 0.6 }}
          animate={{
            y: ['0vh', '108vh'],
            x: [0, s.driftX, -s.driftX * 0.5],
            opacity: [0, 1, 1, 0],
            rotate: [0, s.rotateEnd],
            scale: [0.7, 1.15, 0.9],
          }}
          transition={{
            duration: s.duration,
            delay: s.delay,
            repeat: 1,
            ease: 'easeIn',
          }}
          style={{
            position: 'absolute',
            top: -30,
            left: s.left,
            fontSize: `${s.size}px`,
            color: s.color,
            textShadow: '0 2px 8px rgba(216, 27, 96, 0.28)',
          }}
        >
          {s.glyph}
        </motion.span>
      ))}
    </div>
  );
};
